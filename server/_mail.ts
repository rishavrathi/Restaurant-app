import { bookingEmail, offerEmail, waitEmail } from '../api/_email'
import { cleanEmail, validEmail } from '../api/_otp'

const FROM = () => process.env.NOTIFY_FROM || process.env.OTP_FROM || 'Puzzles <otp@ramaa.tech>'
const REMIND_BEFORE = 3 * 60 * 60 * 1000
const FAILED = 'The email service did not take the message.'
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

async function resend(path: string, body?: unknown) {
  if (!process.env.RESEND_API_KEY) return null
  return fetch(`https://api.resend.com${path}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null)
}

export async function sendMail(b: Record<string, unknown>): Promise<Record<string, unknown>> {
  if (!process.env.RESEND_API_KEY) return { error: 'Email is not set up on the server.' }
  if (b.kind === 'cancel') {
    const id = str(b.id, 64)
    if (!/^[\w-]{8,64}$/.test(id)) return { error: 'That reminder id is not valid.' }
    const r = await resend(`/emails/${id}/cancel`)
    return r?.ok ? { ok: true } : { error: 'The booking reminder could not be cancelled.' }
  }
  if (b.kind === 'campaign') {
    const to = [...new Set((Array.isArray(b.to) ? b.to : []).map(cleanEmail).filter(validEmail))].slice(0, 1000)
    const title = str(b.title, 80)
    if (!to.length || !title) return { error: 'Nobody in this audience has a valid email.' }
    const { html, text } = offerEmail({ title, body: str(b.body, 400), code: str(b.code, 20), expires: str(b.expires, 40) })
    let sent = 0
    for (let i = 0; i < to.length; i += 100) {
      const chunk = to.slice(i, i + 100)
      const r = await resend('/emails/batch', chunk.map((e) => ({ from: FROM(), to: [e], subject: title, html, text })))
      if (r?.ok) sent += chunk.length
    }
    return sent ? { ok: true, sent, total: to.length } : { error: FAILED }
  }
  if (b.kind === 'booking') {
    const to = cleanEmail(b.to)
    if (!validEmail(to)) return { error: 'This booking has no valid email.' }
    const status = b.status === 'cancelled' ? 'cancelled' : 'confirmed'
    const o = { name: str(b.name, 60), when: str(b.when, 60), party: Math.max(1, Math.min(99, Math.round(Number(b.party)) || 1)) }
    const m = bookingEmail(status, o)
    const r = await resend('/emails', { from: FROM(), to: [to], subject: m.subject, html: m.html, text: m.text })
    if (!r?.ok) return { error: FAILED }
    const at = Date.parse(str(b.at, 40))
    if (status !== 'confirmed' || !(at - REMIND_BEFORE > Date.now() + 10 * 60 * 1000)) return { ok: true }
    const rm = bookingEmail('reminder', o)
    const rr = await resend('/emails', { from: FROM(), to: [to], subject: rm.subject, html: rm.html, text: rm.text, scheduled_at: new Date(at - REMIND_BEFORE).toISOString() })
    const reminderId = rr?.ok ? str(((await rr.json().catch(() => null)) as { id?: string } | null)?.id, 64) : ''
    return { ok: true, reminderId: reminderId || undefined, reminder: !!reminderId }
  }
  if (b.kind === 'waitlist') {
    const to = cleanEmail(b.to)
    if (!validEmail(to)) return { error: 'This party has no valid email.' }
    const m = waitEmail({ name: str(b.name, 60) })
    const r = await resend('/emails', { from: FROM(), to: [to], subject: 'Your table at Puzzles is ready', html: m.html, text: m.text })
    return r?.ok ? { ok: true } : { error: FAILED }
  }
  return { error: 'Unknown email kind.' }
}
