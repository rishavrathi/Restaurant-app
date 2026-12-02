'use client'

import { useEffect, useState } from 'react'
import { Check, ShieldCheck, X } from 'lucide-react'
import { useParams } from '@/lib/web'

type Info = { id: string; status: string; total: string; what: string; merchant: string; failure?: string; expiresAt: string; error?: string }
const API = process.env.NEXT_PUBLIC_API_URL ?? ''

export default function DemoBank() {
  const params = useParams()
  const id = params?.get('i') ?? ''
  const [info, setInfo] = useState<Info>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) return
    let live = true
    const load = async () => {
      const r = await fetch(`${API}/api/pay?i=${encodeURIComponent(id)}`).catch(() => null)
      const d = r ? ((await r.json().catch(() => null)) as Info | null) : null
      if (!live) return
      if (!r?.ok || !d) setError(d?.error ?? 'The bank could not reach Puzzles.')
      else setInfo(d)
    }
    load()
    const t = setInterval(load, 1200)
    return () => {
      live = false
      clearInterval(t)
    }
  }, [id])

  const act = async (action: 'approve' | 'decline') => {
    setBusy(true)
    const r = await fetch(`${API}/api/pay`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ i: id, action }) }).catch(() => null)
    const d = r ? ((await r.json().catch(() => null)) as Info | null) : null
    setBusy(false)
    if (!r?.ok || !d) return setError(d?.error ?? 'The bank could not reach Puzzles.')
    setError('')
    setInfo(d)
  }

  const st = info?.status
  return (
    <div className="g-bank">
      <header className="g-bank-head">
        <ShieldCheck size={20} />
        <span>Demo Bank UPI</span>
        <small>Simulated. No real money moves.</small>
      </header>
      <main className="g-bank-card">
        {!id ? <p>This payment link is missing its code.</p> : !info ? <p className="g-muted">{error || 'Loading the payment'}</p> : (
          <>
            <span className="m-label">Pay to</span>
            <h1>{info.merchant}</h1>
            <p className="g-muted">{info.what}</p>
            <strong className="g-bank-amount m-num">{info.total}</strong>
            {st === 'pending' ? (
              <>
                <button type="button" className="m-btn m-btn-primary m-btn-block" disabled={busy} onClick={() => act('approve')}>{busy ? 'Approving' : 'Approve with UPI PIN'}</button>
                <button type="button" className="m-btn m-btn-ghost m-btn-block" disabled={busy} onClick={() => act('decline')}>Decline</button>
              </>
            ) : st === 'processing' ? (
              <div className="g-pay-done" aria-live="polite"><span className="g-spin" aria-hidden="true" /><h3>Sending to Puzzles</h3></div>
            ) : st === 'succeeded' ? (
              <div className="g-pay-done"><span className="g-pay-disc is-ok"><Check size={40} strokeWidth={3} /></span><h3>Paid</h3><p className="g-muted">You can close this tab and go back to Puzzles.</p></div>
            ) : (
              <div className="g-pay-done"><span className="g-pay-disc is-bad"><X size={36} strokeWidth={2.5} /></span><h3>{st === 'failed' ? 'Declined' : st === 'refunded' ? 'Refunded' : 'This payment ended'}</h3><p className="g-muted">{info.failure ?? 'Nothing was charged.'}</p></div>
            )}
            {error ? <small className="g-danger" role="alert">{error}</small> : null}
          </>
        )}
      </main>
    </div>
  )
}
