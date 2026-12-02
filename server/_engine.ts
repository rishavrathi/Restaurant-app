process.env.TZ = process.env.RESTAURANT_TZ || 'Asia/Kathmandu'

import { neon } from '@neondatabase/serverless'
import { apply, diff, findUser, newUser, seed, serverRun, setEffect, viewFor, type Op, type State, type Who } from '@resto/core'
import { readSession } from '../api/_otp'
import { sendMail } from './_mail'

setEffect((body) => sendMail(body))

const OUTLET = 'main'
const SNAP_EVERY = 25
const url = () => process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL || ''
export const sql = () => neon(url())

let cache: { v: number; s: State } | null = null
let ready: Promise<void> | null = null
let chain: Promise<unknown> = Promise.resolve()

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type, authorization, x-device' }
export const json = (body: unknown, status = 200, extra: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...CORS, ...extra } })
export const preflight = () => new Response(null, { status: 204, headers: CORS })

async function init() {
  const q = sql()
  await q.query(`create table if not exists outlet (id text primary key, version bigint not null, snap_version bigint not null, state jsonb not null, updated_at timestamptz not null default now())`)
  await q.query(`create table if not exists outlet_events (outlet text not null, version bigint not null, mutation text, name text not null, actor text, ops jsonb not null, at timestamptz not null default now(), primary key (outlet, version))`)
  await q.query(`create table if not exists mutations (id text primary key, outlet text not null, version bigint not null, result jsonb, notes jsonb, at timestamptz not null default now())`)
  const rows = await q.query(`select 1 from outlet where id = $1`, [OUTLET])
  if (!rows.length) await q.query(`insert into outlet (id, version, snap_version, state) values ($1, 1, 1, $2) on conflict (id) do nothing`, [OUTLET, JSON.stringify(seed())])
}
export const ensure = () => (ready ??= init().catch((e) => {
  ready = null
  throw e
}))

type Q = { query: (text: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] } | Record<string, unknown>[]> }
const rowsOf = (r: { rows: Record<string, unknown>[] } | Record<string, unknown>[]) => (Array.isArray(r) ? r : r.rows)

async function catchUp(q: Q, head: number) {
  if (cache && cache.v === head) return cache
  if (cache && head - cache.v <= 200 && head > cache.v) {
    const ev = rowsOf(await q.query(`select version, ops from outlet_events where outlet = $1 and version > $2 and version <= $3 order by version`, [OUTLET, cache.v, head]))
    if (ev.length === head - cache.v) {
      let s = cache.s
      for (const e of ev) s = apply(s, e.ops as Op[])
      cache = { v: head, s }
      return cache
    }
  }
  const [o] = rowsOf(await q.query(`select snap_version, state from outlet where id = $1`, [OUTLET]))
  let s = o!.state as State
  const snap = Number(o!.snap_version)
  if (snap < head) {
    const ev = rowsOf(await q.query(`select ops from outlet_events where outlet = $1 and version > $2 and version <= $3 order by version`, [OUTLET, snap, head]))
    for (const e of ev) s = apply(s, e.ops as Op[])
  }
  cache = { v: head, s }
  return cache
}

export async function head() {
  await ensure()
  const [r] = await sql().query(`select version from outlet where id = $1`, [OUTLET])
  return Number(r!.version)
}

export async function current() {
  const v = await head()
  return catchUp(sql() as unknown as Q, v)
}

export async function eventsSince(from: number, to: number): Promise<Op[] | null> {
  if (to - from > 300) return null
  const ev = await sql().query(`select version, ops from outlet_events where outlet = $1 and version > $2 and version <= $3 order by version`, [OUTLET, from, to])
  if (ev.length !== to - from) return null
  return ev.flatMap((e) => e.ops as Op[])
}

export function who(req: Request, s: State): Who {
  const auth = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  const dev = (req.headers.get('x-device') ?? '').slice(0, 120) || 'unknown'
  const email = auth ? readSession(auth) : null
  if (email) {
    const p = s.people.find((x) => x.email.toLowerCase() === email && x.status !== 'revoked' && x.status !== 'expired')
    if (p) return { kind: 'staff', person: p, device: dev }
    const u = findUser(s, email)
    if (u) return { kind: 'user', user: u, device: dev }
  }
  return { kind: 'guest', device: dev }
}

export const emailOf = (req: Request) => readSession(req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '')

export type Ran = { v: number; result: unknown; notes: { msg: string; ok: boolean }[]; error?: string; status?: number }

export function run(m: { id: string; name: string; args: unknown[] }, whoFor: (s: State) => Who): Promise<Ran> {
  const next = chain.then(() => runOnce(m, whoFor, 0))
  chain = next.catch(() => {})
  return next
}

async function runOnce(m: { id: string; name: string; args: unknown[] }, whoFor: (s: State) => Who, attempt: number): Promise<Ran> {
  await ensure()
  const q = sql()
  const [h] = await q.query(`select o.version, o.snap_version, x.version as done, x.result, x.notes from outlet o left join mutations x on x.id = $2 where o.id = $1`, [OUTLET, m.id])
  if (h!.done !== null && h!.done !== undefined) return { v: Number(h!.done), result: h!.result, notes: (h!.notes as Ran['notes']) ?? [] }
  const v0 = Number(h!.version)
  const base = await catchUp(q as unknown as Q, v0)
  const w = whoFor(base.s)
  const out = await serverRun(base.s, w, m)
  if (out.error) return { v: v0, result: null, notes: out.notes, error: out.error, status: out.status }
  const ops = diff(base.s, out.next)
  const keep = !m.id.startsWith('sys:')
  const record = (v: number) => q`insert into mutations (id, outlet, version, result, notes) values (${m.id}, ${OUTLET}, ${v}, ${JSON.stringify(out.result ?? null)}, ${JSON.stringify(out.notes)}) on conflict (id) do nothing`
  if (!ops.length) {
    if (keep) await record(v0)
    return { v: v0, result: out.result, notes: out.notes }
  }
  const v = v0 + 1
  const actor = w.kind === 'staff' ? w.person.name : w.kind === 'user' ? w.user.email : w.device
  const snap = v - Number(h!.snap_version) >= SNAP_EVERY
  try {
    await q.transaction([
      q`insert into outlet_events (outlet, version, mutation, name, actor, ops) values (${OUTLET}, ${v}, ${m.id}, ${m.name}, ${actor}, ${JSON.stringify(ops)})`,
      snap ? q`update outlet set version = ${v}, snap_version = ${v}, state = ${JSON.stringify(out.next)}, updated_at = now() where id = ${OUTLET} and version = ${v0}` : q`update outlet set version = ${v}, updated_at = now() where id = ${OUTLET} and version = ${v0}`,
      ...(keep ? [record(v)] : []),
    ])
  } catch (e) {
    cache = null
    if (attempt < 6 && /duplicate key|unique/i.test(e instanceof Error ? e.message : '')) return runOnce(m, whoFor, attempt + 1)
    throw e
  }
  cache = { v, s: out.next }
  return { v, result: out.result, notes: out.notes }
}

const SYSTEM: Who = { kind: 'staff', person: { id: 'system', name: 'Puzzles', email: '', roles: ['master_admin'], status: 'active', invitedAt: '' }, device: 'Server' }
let lastTick = 0
export async function tickIfDue(force = false) {
  const now = Date.now()
  if (!force && now - lastTick < 10_000) return
  lastTick = now
  const s = cache?.s
  if (!force && s?.tickAt && now - new Date(s.tickAt).getTime() < 10_000) return
  await run({ id: `sys:tick:${now}`, name: 'tick', args: [] }, () => SYSTEM).catch(() => {})
}

export function serverCommand(name: string, args: unknown[], as: Who = SYSTEM) {
  return run({ id: `sys:${name}:${Date.now()}:${Math.random().toString(36).slice(2)}`, name, args }, () => as)
}

export function ensureUser(email: string) {
  return serverCommand('ensureUser', [email])
}

export { viewFor, newUser }
