import { waitUntil } from '@vercel/functions'
import { money, tabTotals } from '@resto/core'
import { current, json, preflight, serverCommand, tickIfDue } from './_engine'

export const OPTIONS = preflight
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function info(id: string) {
  const { s } = await current()
  const it = s.intents.find((x) => x.id === id)
  if (!it) return null
  const tab = it.purpose !== 'deposit' ? s.tabs.find((x) => x.id === it.ref) : undefined
  const b = it.purpose === 'deposit' ? s.bookings.find((x) => x.id === it.ref) : undefined
  const what = b ? `Booking deposit, ${b.party} guests` : tab?.tableLabel ? `Table ${tab.tableLabel}, bill #${tab.no}` : tab ? `Pickup #${tab.no}` : 'Puzzles'
  return { id: it.id, status: it.status, amount: it.amount, tip: it.tip, total: money(s, it.amount + it.tip), what, merchant: s.settings.restaurant, method: it.method, failure: it.failure, expiresAt: it.expiresAt, due: tab ? money(s, tabTotals(s, tab).due) : undefined }
}

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('i') ?? ''
  if (!/^[\w-]{20,60}$/.test(id)) return json({ error: 'That payment link is not valid.' }, 400)
  try {
    await tickIfDue()
    const d = await info(id)
    return d ? json(d) : json({ error: 'That payment is gone.' }, 404)
  } catch {
    return json({ error: 'The demo bank could not reach Puzzles.' }, 503)
  }
}

export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { i?: string; action?: string } | null
  const id = b?.i ?? ''
  if (!/^[\w-]{20,60}$/.test(id) || (b?.action !== 'approve' && b?.action !== 'decline')) return json({ error: 'That request was not valid.' }, 400)
  try {
    const guest = { kind: 'guest' as const, device: 'Demo bank' }
    const r = b.action === 'approve' ? await serverCommand('payIntent', [id, 'upi'], guest) : await serverCommand('declineIntent', [id], guest)
    if (r.error) return json({ error: r.error }, r.status ?? 400)
    const res = r.result as { ok?: boolean; msg?: string } | null
    if (b.action === 'approve' && res && res.ok === false) return json({ error: res.msg }, 409)
    if (b.action === 'approve') waitUntil(sleep(1400).then(() => tickIfDue(true)))
    return json(await info(id))
  } catch {
    return json({ error: 'The demo bank could not reach Puzzles.' }, 503)
  }
}
