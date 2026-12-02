'use client'

import { useEffect, useState } from 'react'
import { Lock } from 'lucide-react'
import { CATS, stateWord, stateToken, tagFor } from '@resto/core'

export { CATS, stateWord }
export const stateColor: Record<string, string> = Object.fromEntries(Object.entries(stateToken).map(([k, t]) => [k, `var(--${t})`]))

export function ActionTag({ action }: { action: string }) {
  const [label, token] = tagFor(action)
  const bg = `var(--${token})`
  const dark = bg === 'var(--ink)'
  const plain = bg === 'var(--surface-3)'
  return (
    <span className="m-tag" style={{ background: bg, color: dark ? 'var(--canvas)' : plain ? 'var(--ink)' : 'var(--on-pop)', minWidth: 88, justifyContent: 'center', flex: 'none' }}>
      {label}
    </span>
  )
}



export function useTick(ms = 30_000) {
  const [, set] = useState(0)
  useEffect(() => {
    const t = setInterval(() => set((x) => x + 1), ms)
    return () => clearInterval(t)
  }, [ms])
}

export function useQueryFlag(key: string) {
  const [v, setV] = useState<string | null>(null)
  useEffect(() => {
    const p = new URLSearchParams(window.location.search)
    setV(p.get(key))
    if (p.has(key)) {
      p.delete(key)
      const q = p.toString()
      window.history.replaceState(null, '', window.location.pathname + (q ? `?${q}` : ''))
    }
  }, [key])
  return [v, setV] as const
}

export function OwnerOnly({ title }: { title: string }) {
  return (
    <div className="a-page">
      <header className="a-page-head">
        <div>
          <h1>{title}</h1>
        </div>
      </header>
      <div className="a-card">
        <div className="a-empty">
          <span className="a-empty-ico">
            <Lock aria-hidden="true" />
          </span>
          <h3>Only the owner can open {title.toLowerCase()}.</h3>
          <p>Ask the owner if something here needs changing. Every change on this page is written to the audit log.</p>
        </div>
      </div>
    </div>
  )
}
