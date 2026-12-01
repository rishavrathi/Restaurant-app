'use client'

import { useEffect, useState } from 'react'
import { Lock } from 'lucide-react'
import type { PayableCategory } from '@/lib/types'

export const CATS: Record<PayableCategory, string> = { rent: 'Rent', utilities: 'Utilities', salaries: 'Salaries', supplier: 'Supplier', maintenance: 'Maintenance', marketing: 'Marketing', subscription: 'Subscription', other: 'Other' }

export const stateWord: Record<string, string> = { free: 'Free', reserved: 'Reserved', seated: 'Seated', ordered: 'Ordered', served: 'Served', bill_requested: 'Bill asked', paid: 'Paid', cleaning: 'Cleaning' }
export const stateColor: Record<string, string> = { free: 'var(--status-free)', reserved: 'var(--status-reserved)', seated: 'var(--status-seated)', ordered: 'var(--status-ordered)', served: 'var(--status-ordered)', bill_requested: 'var(--status-bill)', paid: 'var(--success)', cleaning: 'var(--status-cleaning)' }

const TAGS: Record<string, [string, string]> = {
  void: ['Void', 'var(--pop-rose)'],
  discount: ['Discount', 'var(--accent)'],
  refund: ['Refund', 'var(--pop-rose)'],
  credit_note: ['Refund', 'var(--pop-rose)'],
  shift: ['Cash', 'var(--ink)'],
  clearance: ['Clearance', 'var(--pop-mint)'],
  reprint: ['Reprint', 'var(--pop-lilac)'],
  menu: ['Menu', 'var(--pop-butter)'],
  stock: ['Stock', 'var(--pop-sky)'],
  person: ['People', 'var(--pop-lilac)'],
  approval: ['Approval', 'var(--pop-mint)'],
  payment: ['Payment', 'var(--pop-mint)'],
  payable: ['To pay', 'var(--pop-butter)'],
  receivable: ['Collect', 'var(--pop-sky)'],
  table: ['Floor', 'var(--pop-sky)'],
  order: ['Order', 'var(--accent)'],
  settings: ['Settings', 'var(--ink)'],
  guest: ['Guest', 'var(--metallic)'],
  po: ['Purchase', 'var(--pop-sky)'],
  session: ['Sign-in', 'var(--surface-3)'],
}

export function ActionTag({ action }: { action: string }) {
  const [verb, rest] = action.split('.')
  const key = rest === 'void' || verb.includes('void') ? 'void' : rest === 'discount' || verb === 'discount' ? 'discount' : rest === 'reprint' ? 'reprint' : rest === 'credit_note' || verb === 'refund' ? 'refund' : verb === 'item' ? 'void' : verb
  const [label, bg] = TAGS[key] ?? [verb, 'var(--surface-3)']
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
