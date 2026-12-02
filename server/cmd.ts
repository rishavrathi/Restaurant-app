import { waitUntil } from '@vercel/functions'
import { json, preflight, run, tickIfDue, who } from './_engine'

export const OPTIONS = preflight
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { id?: unknown; name?: unknown; args?: unknown } | null
  if (!b || typeof b.id !== 'string' || !/^[\w:-]{8,80}$/.test(b.id) || b.id.startsWith('sys:') || typeof b.name !== 'string' || !Array.isArray(b.args)) return json({ error: 'That request was not valid.' }, 400)
  const m = { id: b.id, name: b.name, args: b.args }
  try {
    const r = await run(m, (s) => who(req, s))
    if (r.error) return json({ error: r.error }, r.status ?? 400)
    if (m.name === 'payIntent' && (r.result as { ok?: boolean } | null)?.ok) waitUntil(sleep(2100).then(() => tickIfDue(true)))
    else waitUntil(tickIfDue())
    return json({ v: r.v, result: r.result, notes: r.notes })
  } catch {
    return json({ error: 'Puzzles could not save that. Try again.' }, 503)
  }
}
