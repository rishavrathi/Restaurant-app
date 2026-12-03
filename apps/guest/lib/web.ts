'use client'

import { useEffect, useState } from 'react'
import { startSession, type SessionResult } from '@resto/core'

export function deviceKey() {
  try {
    let k = localStorage.getItem('puzzles-device')
    if (!k) {
      k = `web:${crypto.randomUUID()}`
      localStorage.setItem('puzzles-device', k)
    }
    return k
  } catch {
    return 'web:private'
  }
}

export function useMounted() {
  const [m, setM] = useState(false)
  useEffect(() => setM(true), [])
  return m
}

export function useParams() {
  const [p, setP] = useState<URLSearchParams | null>(null)
  useEffect(() => setP(new URLSearchParams(window.location.search)), [])
  return p
}

export function useTick(ms = 15_000) {
  const [, set] = useState(0)
  useEffect(() => {
    const t = setInterval(() => set((x) => x + 1), ms)
    return () => clearInterval(t)
  }, [ms])
}

export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? ''
const API = process.env.NEXT_PUBLIC_API_URL ?? ''

export async function sendCode(email: string): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  const res = await fetch(`${API}/api/otp/send`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }) }).catch(() => null)
  if (!res) return { ok: false, error: 'No connection. Check your internet and try again.' }
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.token) return { ok: false, error: data.error ?? 'The code email could not be sent. Try again in a minute.' }
  return { ok: true, token: data.token }
}

export async function checkCode(email: string, code: string, token: string): Promise<SessionResult> {
  const res = await fetch(`${API}/api/otp/verify`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, code }) }).catch(() => null)
  const data = res ? await res.json().catch(() => ({})) : {}
  if (!res?.ok || data.email !== email.trim().toLowerCase()) return { ok: false, error: res ? (data.error ?? 'Could not check the code. Try again.') : 'No connection. Check your internet and try again.' }
  return startSession(data.session)
}

export const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
