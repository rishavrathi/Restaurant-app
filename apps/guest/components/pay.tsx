'use client'

import { useEffect, useState } from 'react'
import { Check, X } from 'lucide-react'
import { cancelIntent, createIntent, money, payIntent, useStore, type IntentPurpose } from '@resto/core'
import { BASE } from '@/lib/web'
import { Sheet } from '@/components/ui'

const groups = (v: string) => v.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim()

export function PaySheet({ open, onClose, purpose, refId, title, tip = 0, onPaid }: { open: boolean; onClose: () => void; purpose: IntentPurpose; refId: string; title: string; tip?: number; onPaid?: () => void }) {
  const s = useStore()
  const [id, setId] = useState<string>()
  const [err, setErr] = useState('')
  const [method, setMethod] = useState<'upi' | 'card'>('card')
  const [card, setCard] = useState('')
  const [otp, setOtp] = useState<string>()
  const [cardErr, setCardErr] = useState('')
  const it = s.intents.find((x) => x.id === id)

  const start = () => {
    setErr('')
    setCard('')
    setOtp(undefined)
    setCardErr('')
    const r = createIntent(purpose, refId, { tip })
    if (!r.ok) return setErr(r.msg)
    setId(r.id)
  }

  useEffect(() => {
    if (open) start()
    else setId(undefined)
  }, [open])

  useEffect(() => {
    if (it?.status === 'succeeded') onPaid?.()
  }, [it?.status])

  const close = () => {
    if (it?.status === 'pending') cancelIntent(it.id)
    onClose()
  }

  const payCard = () => {
    if (!it) return
    const r = payIntent(it.id, 'card', { number: card, otp })
    if (r.ok) return setCardErr('')
    if (r.otp && otp === undefined) setOtp('')
    setCardErr(r.msg)
  }

  const total = it ? it.amount + it.tip : 0
  let body
  let footer
  if (err || (id && !it)) {
    body = <div className="m-banner is-danger">{err || 'Puzzles could not start this payment. Try again.'}</div>
    footer = <button type="button" className="m-btn m-btn-primary m-btn-block" onClick={start}>Try again</button>
  } else if (!it) {
    body = <p className="g-muted">Starting the payment</p>
  } else if (it.status === 'succeeded') {
    body = (
      <div className="g-pay-done">
        <span className="g-pay-disc is-ok"><Check size={40} strokeWidth={3} /></span>
        <h3>{money(s, total)} paid</h3>
        <p className="g-muted m-num">{it.method === 'card' ? `${it.card?.brand} ending ${it.card?.last4}` : 'UPI'} · Ref {it.id.slice(-6).toUpperCase()}</p>
      </div>
    )
    footer = <button type="button" className="m-btn m-btn-primary m-btn-block" onClick={onClose}>Done</button>
  } else if (it.status === 'processing') {
    body = (
      <div className="g-pay-done" aria-live="polite">
        <span className="g-spin" aria-hidden="true" />
        <h3>Confirming with the bank</h3>
        <p className="g-muted">This takes a couple of seconds. Keep this open.</p>
      </div>
    )
  } else if (it.status !== 'pending') {
    body = (
      <div className="g-pay-done">
        <span className="g-pay-disc is-bad"><X size={36} strokeWidth={2.5} /></span>
        <h3>{it.status === 'failed' ? 'Payment did not go through' : 'Payment timed out'}</h3>
        <p className="g-muted">{it.failure ?? 'Nothing was charged. Start again when you are ready.'}</p>
      </div>
    )
    footer = <button type="button" className="m-btn m-btn-primary m-btn-block" onClick={start}>Try again</button>
  } else {
    body = (
      <>
        <div className="g-inline" role="radiogroup" aria-label="Pay with">
          <button type="button" className="m-chip" role="radio" aria-checked={method === 'card'} aria-pressed={method === 'card'} onClick={() => setMethod('card')}>Card</button>
          <button type="button" className="m-chip" role="radio" aria-checked={method === 'upi'} aria-pressed={method === 'upi'} onClick={() => setMethod('upi')}>UPI app</button>
        </div>
        {method === 'card' ? (
          <>
            <label className="g-field">
              <span>Card number</span>
              <input className={`m-input m-num${cardErr ? ' is-error' : ''}`} inputMode="numeric" autoComplete="cc-number" value={card} placeholder="4242 4242 4242 4242" onChange={(e) => { setCard(groups(e.target.value)); setCardErr('') }} />
              {cardErr ? <small className="g-danger" role="alert">{cardErr}</small> : <small>Demo cards: 4242 4242 4242 4242 pays, 4000 0000 0000 0002 is declined, 4000 0000 0000 3220 asks for a code.</small>}
            </label>
            {otp !== undefined && (
              <label className="g-field">
                <span>Code from your bank</span>
                <input className="m-input m-num" inputMode="numeric" autoComplete="one-time-code" autoFocus value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} />
                <small>The demo code is 123456.</small>
              </label>
            )}
          </>
        ) : (
          <p className="g-muted">Your UPI app opens in a new tab. Approve the payment there and come back. This is a demo bank, so no real money moves.</p>
        )}
      </>
    )
    footer =
      method === 'card' ? (
        <button type="button" className="m-btn m-btn-primary m-btn-block" disabled={card.replace(/\D/g, '').length < 13 || (otp !== undefined && otp.length < 6)} onClick={payCard}>Pay {money(s, total)}</button>
      ) : (
        <a className="m-btn m-btn-primary m-btn-block" href={`${BASE}/pay?i=${it.id}`} target="_blank" rel="noreferrer">Open UPI app</a>
      )
  }

  return (
    <Sheet open={open} onClose={close} title={title} sub={it ? `${money(s, total)}${it.tip ? `, with ${money(s, it.tip)} tip` : ''}` : undefined} footer={footer}>
      {body}
    </Sheet>
  )
}
