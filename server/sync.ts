import { etagOf, viewFor } from '@resto/core'
import { current, eventsSince, head, json, preflight, tickIfDue, who } from './_engine'

export const OPTIONS = preflight
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams
  const since = Math.max(0, Number(q.get('v')) || 0)
  const tag = q.get('e') ?? ''
  const wait = Math.min(25, Math.max(0, Number(q.get('w')) || 0)) * 1000
  const until = Date.now() + wait
  try {
    await tickIfDue()
    let st = await current()
    const w = who(req, st.s)
    if (w.kind === 'staff') {
      while (st.v === since && Date.now() < until) {
        await sleep(350)
        if ((await head()) !== since) st = await current()
      }
      if (st.v === since) return new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*', 'cache-control': 'no-store' } })
      if (since > 0 && since < st.v) {
        const ops = await eventsSince(since, st.v)
        if (ops) return json({ v: st.v, ops })
      }
      return json({ v: st.v, full: st.s })
    }
    let view = viewFor(st.s, w)
    let e = etagOf(view)
    while (e === tag && Date.now() < until) {
      await sleep(400)
      const h = await head()
      if (h !== st.v) {
        st = await current()
        view = viewFor(st.s, who(req, st.s))
        e = etagOf(view)
      }
    }
    if (e === tag) return new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*', 'cache-control': 'no-store' } })
    return json({ v: st.v, full: view, etag: e })
  } catch {
    return json({ error: 'Puzzles could not reach its database.' }, 503)
  }
}
