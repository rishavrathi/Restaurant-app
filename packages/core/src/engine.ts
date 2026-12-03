import { useSyncExternalStore } from 'react'
import { produce, setAutoFreeze } from 'immer'
import { newId, withSeed } from '@resto/domain'
import { apply, type Op } from './sync'
import type { Person, State, User } from './types'

setAutoFreeze(false)

export type Storage = { getItem: (key: string) => string | null | undefined; setItem: (key: string, value: string) => void }
export type StoreConfig = { storage: Storage; device: string; api?: string; key?: string; deviceKey?: string }
export type Access = 'guest' | 'user' | 'staff' | 'kitchen' | 'floor' | 'admin' | 'owner' | 'server'
export type Who = { kind: 'staff'; person: Person; device: string } | { kind: 'user'; user: User; device: string } | { kind: 'guest'; device: string }
export type Note = { msg: string; ok: boolean }
type Guard = (s: State, who: Who, args: unknown[]) => string | null
type Cmd = { fn: (...a: never[]) => unknown; access: Access; guard?: Guard }
export type Mutation = { id: string; name: string; args: unknown[]; at?: number; tries?: number }

const LOCAL = ['session', 'userSession', 'apiToken'] as const
type Local = Pick<State, (typeof LOCAL)[number]>

let config: StoreConfig | null = null
let blankState: () => State = () => ({}) as State
let state = {} as State
let base = {} as State
let version = 0
let etag = ''
let pending: Mutation[] = []
let ready = false
let depth = 0
let replaying = false
let onServer = false
let effects: Promise<unknown>[] = []
let notes: Note[] = []
const registry = new Map<string, Cmd>()
const listeners = new Set<() => void>()

let noteFn: (msg: string, ok: boolean) => void = () => {}
export const onMail = (fn: (msg: string, ok: boolean) => void) => {
  noteFn = fn
}
export const onNote = onMail
export function note(msg: string, ok: boolean) {
  if (onServer) notes.push({ msg, ok })
  else noteFn(msg, ok)
}

const pickLocal = (s: State): Local => ({ session: s.session, userSession: s.userSession, apiToken: s.apiToken })
const strip = (s: State): State => {
  const out = { ...s }
  for (const k of LOCAL) delete out[k]
  return out
}

export const device = () => config?.device ?? 'Unknown device'
export const deviceKey = () => config?.deviceKey ?? ''
export const apiBase = () => config?.api
export const isServer = () => onServer
export const inCommand = () => depth > 0

export function setBlank(fn: () => State) {
  blankState = fn
  if (!ready && !state.settings) state = fn()
}

function emit() {
  listeners.forEach((l) => l())
}

const cacheKey = () => config?.key ?? 'puzzles'
let saveTimer: ReturnType<typeof setTimeout> | undefined
export function flushStore() {
  if (!saveTimer || !config) return
  clearTimeout(saveTimer)
  saveTimer = undefined
  try {
    config.storage.setItem(cacheKey(), JSON.stringify({ v: version, etag, base, pending, local: pickLocal(state) }))
  } catch {}
}
function save() {
  if (onServer || !config) return
  saveTimer ??= setTimeout(flushStore, 500)
}

export function configureStore(c: StoreConfig) {
  config = c
  state = blankState()
  base = strip(state)
  version = 0
  etag = ''
  pending = []
  ready = false
  try {
    const raw = c.storage.getItem(cacheKey())
    if (raw) {
      const d = JSON.parse(raw) as { v: number; etag?: string; base: State; pending: Mutation[]; local: Local }
      if (d.base?.settings) {
        base = d.base
        version = d.v
        etag = d.etag ?? ''
        pending = d.pending ?? []
        ready = true
      }
      state = { ...base, ...d.local } as State
      if (pending.length) rebuild(false)
    }
  } catch {}
}

export const getState = () => state
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export function useStore(): State
export function useStore<T>(pick: (s: State) => T): T
export function useStore<T>(pick?: (s: State) => T): State | T {
  const get: () => State | T = pick ? () => pick(state) : () => state
  return useSyncExternalStore<State | T>(subscribe, get, get)
}
const readyListeners = new Set<() => void>()
export function useReady() {
  return useSyncExternalStore(
    (fn) => {
      readyListeners.add(fn)
      return () => readyListeners.delete(fn)
    },
    () => ready,
    () => ready,
  )
}
export const isReady = () => ready

export function act(fn: (s: State) => void) {
  const prev = state
  const next = produce(prev, (d) => {
    fn(d)
  })
  if (next === prev) return
  state = next
  if (!replaying && depth === 0) {
    emit()
    save()
  }
}

export function command<A extends unknown[], R>(name: string, access: Access, fn: (...a: A) => R, guard?: Guard): (...a: A) => R {
  registry.set(name, { fn: fn as Cmd['fn'], access, guard })
  return (...args: A): R => {
    if (depth > 0 || onServer) return fn(...args)
    const m: Mutation = { id: newId(), name, args: JSON.parse(JSON.stringify(args ?? [])) }
    depth++
    let out: R
    try {
      out = withSeed(m.id, () => fn(...args))
    } finally {
      depth--
    }
    const refused = !!out && typeof out === 'object' && (out as { ok?: unknown }).ok === false
    if (access !== 'server' && !refused) {
      pending.push(m)
      emit()
      save()
      kick()
    }
    return out
  }
}

function rebuild(notify = true) {
  const loc = pickLocal(state)
  replaying = true
  depth++
  state = { ...base, ...loc } as State
  for (const m of pending) {
    const c = registry.get(m.name)
    if (!c) continue
    try {
      withSeed(m.id, () => (c.fn as (...a: unknown[]) => unknown)(...m.args))
    } catch {}
  }
  depth--
  replaying = false
  if (notify) {
    emit()
    save()
  }
}

export function setLocal(patch: Partial<Local>) {
  state = { ...state, ...patch }
  emit()
  save()
  flushStore()
}

export function resetSync() {
  base = strip(blankState())
  version = 0
  etag = ''
  pending = []
  ready = false
  readyListeners.forEach((l) => l())
  rebuild()
  restart()
}

export function mail(body: Record<string, unknown>, done?: (r: Record<string, unknown>) => string): Promise<Record<string, unknown> | null> {
  if (!onServer) return Promise.resolve(null)
  const p = (effect?.(body) ?? Promise.resolve(null)).then((r) => {
    if (r && 'error' in r) note(`Email not sent. ${String(r.error)}`, false)
    else if (r && done) note(done(r), true)
    return r
  })
  effects.push(p)
  return p
}

let effect: ((body: Record<string, unknown>) => Promise<Record<string, unknown> | null>) | undefined
export function setEffect(fn: typeof effect) {
  effect = fn
}

export const commandAccess = (name: string) => registry.get(name)?.access

export async function serverRun(s: State, who: Who, m: { id: string; name: string; args: unknown[] }): Promise<{ next: State; result: unknown; notes: Note[]; error?: string; status?: number }> {
  const c = registry.get(m.name)
  if (!c) return { next: s, result: null, notes: [], error: 'That action does not exist.', status: 400 }
  const denied = allowed(s, who, c, m.args)
  if (denied) return { next: s, result: null, notes: [], error: denied, status: 403 }
  onServer = true
  notes = []
  effects = []
  state = { ...s, session: who.kind === 'staff' ? { personId: who.person.id, at: new Date().toISOString() } : undefined, userSession: who.kind === 'user' ? { userId: who.user.id, at: new Date().toISOString() } : undefined } as State
  const prevDevice = config?.device
  config = { ...(config ?? { storage: { getItem: () => null, setItem: () => {} } }), device: who.device }
  depth++
  try {
    const result = await withSeed(m.id, () => (c.fn as (...a: unknown[]) => unknown)(...m.args))
    while (effects.length) {
      const batch = effects
      effects = []
      await Promise.allSettled(batch)
    }
    return { next: strip(state), result, notes }
  } catch (e) {
    return { next: s, result: null, notes, error: e instanceof Error ? e.message : 'The action failed.', status: 500 }
  } finally {
    depth--
    onServer = false
    if (config) config.device = prevDevice ?? config.device
  }
}

function allowed(s: State, who: Who, c: Cmd, args: unknown[]): string | null {
  const roles = who.kind === 'staff' ? who.person.roles : []
  const staff = who.kind === 'staff'
  const admin = roles.includes('admin') || roles.includes('master_admin')
  if (c.access === 'server' && !(who.kind === 'staff' && who.person.id === 'system')) return 'That action runs on the server only.'
  const ok =
    c.access === 'guest' ||
    (c.access === 'user' && who.kind === 'user') ||
    (c.access === 'staff' && staff) ||
    (c.access === 'kitchen' && (roles.includes('kitchen_admin') || admin)) ||
    (c.access === 'floor' && (roles.includes('waiter') || admin)) ||
    (c.access === 'admin' && admin) ||
    (c.access === 'owner' && roles.includes('master_admin')) ||
    (c.access === 'server' && who.kind === 'staff' && who.person.id === 'system')
  if (!ok) return who.kind === 'guest' ? 'Sign in to do that.' : 'Your role cannot do that.'
  return c.guard ? c.guard(s, who, args) : null
}

export function useCommandAccess() {
  return registry
}

let running = false
let wake: (() => void) | null = null
let abort: AbortController | null = null
let paused = false
let pushing = false
let lastPull = 0

const headers = (): Record<string, string> => {
  const h: Record<string, string> = { 'content-type': 'application/json', 'x-device': deviceKey() || device() }
  if (state.apiToken) h.authorization = `Bearer ${state.apiToken}`
  return h
}

function kick() {
  push()
}

async function push() {
  if (pushing || config?.api === undefined) return
  pushing = true
  try {
    while (pending.some((m) => m.at === undefined)) {
      const m = pending.find((x) => x.at === undefined)!
      const r = await fetch(`${config.api}/api/cmd`, { method: 'POST', headers: headers(), body: JSON.stringify({ id: m.id, name: m.name, args: m.args, device: device() }) }).catch(() => null)
      if (!r) {
        m.tries = (m.tries ?? 0) + 1
        await sleep(Math.min(8000, 500 * 2 ** Math.min(m.tries, 4)))
        continue
      }
      const data = (await r.json().catch(() => null)) as { v?: number; result?: { ok?: boolean; msg?: string } | null; notes?: Note[]; error?: string } | null
      if (!r.ok || !data || data.v === undefined) {
        if (r.status >= 500 && (m.tries ?? 0) < 4) {
          m.tries = (m.tries ?? 0) + 1
          await sleep(800 * m.tries)
          continue
        }
        pending = pending.filter((x) => x !== m)
        rebuild()
        noteFn(data?.error ?? 'That change did not go through. Try again.', false)
        continue
      }
      m.at = data.v
      data.notes?.forEach((n) => noteFn(n.msg, n.ok))
      if (data.result && typeof data.result === 'object' && data.result.ok === false && data.result.msg && !('requested' in data.result)) noteFn(data.result.msg, false)
      save()
      wake?.()
      if (version >= data.v) settle()
    }
  } finally {
    pushing = false
  }
}

function settle() {
  const before = pending.length
  pending = pending.filter((m) => m.at === undefined || m.at > version)
  if (before !== pending.length || before) rebuild()
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

async function pullOnce(wait: number) {
  if (config?.api === undefined) return false
  abort = new AbortController()
  const t = setTimeout(() => abort?.abort(), (wait + 10) * 1000)
  try {
    const r = await fetch(`${config.api}/api/sync?v=${version}&e=${encodeURIComponent(etag)}&w=${wait}`, { headers: headers(), signal: abort.signal })
    if (r.status === 204) return true
    if (!r.ok) return false
    const d = (await r.json()) as { v: number; ops?: Op[]; full?: State; etag?: string }
    if (d.full) {
      base = d.full
      etag = d.etag ?? ''
    } else if (d.ops) base = apply(base, d.ops)
    version = d.v
    lastPull = Date.now()
    versionWaiters.forEach((f) => f())
    const first = !ready
    ready = true
    if (first) readyListeners.forEach((l) => l())
    settle()
    if (!pending.length) {
      const loc = pickLocal(state)
      state = { ...base, ...loc } as State
      emit()
      save()
    }
    return true
  } catch {
    return false
  } finally {
    clearTimeout(t)
    abort = null
  }
}

async function loop() {
  let fails = 0
  while (running) {
    if (paused) {
      await new Promise<void>((r) => (wake = r))
      wake = null
      continue
    }
    const ok = await pullOnce(ready ? 25 : 0)
    fails = ok ? 0 : fails + 1
    if (!ok) await Promise.race([sleep(Math.min(10_000, 500 * 2 ** Math.min(fails, 5))), new Promise<void>((r) => (wake = r))])
  }
}

export function startSync() {
  if (running || !config || config.api === undefined) return
  running = true
  loop()
  push()
}
function restart() {
  abort?.abort()
  push()
}
export function pauseSync(p: boolean) {
  paused = p
  if (p) abort?.abort()
  else {
    wake?.()
    push()
  }
}
export const syncInfo = () => ({ version, pending: pending.length, ready, lastPull })

export async function api(path: string, body?: unknown): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  if (config?.api === undefined) return { ok: false, status: 0, data: { error: 'This app is not connected to the Puzzles server.' } }
  const r = await fetch(`${config.api}${path}`, { method: body === undefined ? 'GET' : 'POST', headers: headers(), body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => null)
  if (!r) return { ok: false, status: 0, data: { error: 'Check the internet connection and try again.' } }
  const data = ((await r.json().catch(() => ({}))) ?? {}) as Record<string, unknown>
  return { ok: r.ok, status: r.status, data }
}

const versionWaiters = new Set<() => void>()
function waitVersion(v: number, ms = 6000) {
  if (version >= v) return Promise.resolve()
  return new Promise<void>((res) => {
    const done = () => {
      versionWaiters.delete(check)
      clearTimeout(t)
      res()
    }
    const check = () => version >= v && done()
    const t = setTimeout(done, ms)
    versionWaiters.add(check)
    wake?.()
  })
}

export async function remote<R = { ok: boolean; msg: string }>(name: string, ...args: unknown[]): Promise<R> {
  const r = await api('/api/cmd', { id: newId(), name, args, device: device() })
  const d = r.data as { v?: number; result?: R; notes?: Note[]; error?: string }
  if (!r.ok || d.v === undefined) return { ok: false, msg: d.error ?? 'Could not reach Puzzles. Check the connection and try again.' } as R
  d.notes?.forEach((n) => noteFn(n.msg, n.ok))
  await waitVersion(d.v)
  return (d.result ?? { ok: true, msg: '' }) as R
}
