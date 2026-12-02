import { head, json } from './_engine'

export async function GET() {
  try {
    const v = await head()
    return json({ ok: true, version: v, tz: process.env.TZ })
  } catch (e) {
    return json({ ok: false, db: !!process.env.DATABASE_URL, error: e instanceof Error ? e.message.slice(0, 120) : 'error' }, 503)
  }
}
