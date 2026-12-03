import { findUser } from '@resto/core'
import { current, emailOf, ensureUser, json, preflight, serverCommand } from './_engine'

export const OPTIONS = preflight

export async function POST(req: Request) {
  const email = emailOf(req)
  if (!email) return json({ error: 'Your sign-in expired. Ask for a new code.' }, 401)
  const body = (await req.json().catch(() => ({}))) as { want?: string }
  try {
    let { s } = await current()
    const p = s.people.find((x) => x.email.toLowerCase() === email)
    if (p) {
      if (p.status === 'revoked') return json({ error: 'Access for this email was revoked. Ask the owner to restore it.' }, 403)
      if (p.status === 'expired') return json({ error: 'This invite expired. Ask the owner to send a new one.' }, 403)
      if (body.want === 'admin' && !p.roles.some((r) => r === 'admin' || r === 'master_admin')) return json({ error: 'The web dashboard is for admins and the owner. Use the Puzzles app for the kitchen and floor.' }, 403)
      await serverCommand('staffSignIn', [p.id, (req.headers.get('x-device') ?? 'Unknown device').slice(0, 80)])
      return json({ kind: 'staff', personId: p.id, roles: p.roles })
    }
    if (body.want === 'admin') return json({ error: 'This email has no invite for Puzzles. Ask the owner to invite you.' }, 403)
    let u = findUser(s, email)
    if (!u) {
      await ensureUser(email)
      s = (await current()).s
      u = findUser(s, email)
    }
    if (!u) return json({ error: 'Could not set up your account. Try again.' }, 500)
    return json({ kind: 'user', userId: u.id, onboarded: u.onboarded })
  } catch {
    return json({ error: 'Puzzles could not reach its database. Try again in a moment.' }, 503)
  }
}
