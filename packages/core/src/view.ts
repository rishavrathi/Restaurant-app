import type { Who } from './engine'
import { LIVE_BOOKING } from './visits'
import type { State } from './types'

const DAY = 86_400_000

export function viewFor(s: State, who: Who): State {
  if (who.kind === 'staff') return s
  const uid = who.kind === 'user' ? who.user.id : undefined
  const devices = new Set([who.device, uid ? `user:${uid}` : ''].filter(Boolean))
  const links = s.guestLinks.filter((l) => devices.has(l.device))
  const tabIds = new Set(links.map((l) => l.tabId).filter(Boolean) as string[])
  const mineTab = (t: { id: string; userId?: string }) => (!!uid && t.userId === uid) || tabIds.has(t.id)
  const horizon = Date.now() + 21 * DAY
  const since = Date.now() - DAY
  return {
    version: s.version,
    seededOn: s.seededOn,
    settings: s.settings,
    people: [],
    areas: s.areas,
    tables: s.tables.map((t) => ({ id: t.id, label: t.label, areaId: t.areaId, seats: t.seats, shape: t.shape, x: t.x, y: t.y, rot: t.rot, state: t.state, seatedAt: t.seatedAt, tabId: t.tabId, request: t.tabId && tabIds.has(t.tabId) ? t.request : undefined, reservedFor: t.state === 'reserved' ? 'Reserved' : undefined })),
    stations: s.stations,
    categories: s.categories,
    modGroups: s.modGroups,
    menu: s.menu.map(({ cost: _c, ...m }) => ({ ...m, cost: 0 })),
    tabs: s.tabs.filter(mineTab),
    nextOrderNo: s.nextOrderNo,
    nextBillNo: s.nextBillNo,
    shifts: [],
    clearances: [],
    history: [],
    stock: [],
    suppliers: [],
    pos: [],
    nextPoNo: s.nextPoNo,
    waste: [],
    counts: [],
    payables: [],
    customers: [],
    receivables: [],
    guests: [],
    feedback: uid ? s.feedback.filter((f) => f.userId === uid) : [],
    bookings: s.bookings
      .filter((b) => (uid && b.userId === uid) || (LIVE_BOOKING.includes(b.status) && new Date(b.at).getTime() > since && new Date(b.at).getTime() < horizon))
      .map((b) => (uid && b.userId === uid ? b : { id: b.id, name: '', email: '', party: b.party, at: b.at, tableId: b.tableId, status: b.status, holdUntil: b.holdUntil, specialId: b.specialId })),
    waitlist: s.waitlist.filter((w) => (uid && w.userId === uid) || w.status === 'waiting' || w.status === 'notified').map((w) => (uid && w.userId === uid ? w : { id: w.id, name: '', party: w.party, joinedAt: w.joinedAt, quoted: w.quoted, status: w.status })),
    approvals: [],
    events: [],
    notices: [],
    ticketOrder: {},
    users: uid ? s.users.filter((u) => u.id === uid) : [],
    specials: s.specials,
    loyalty: s.loyalty,
    campaigns: [],
    guestLinks: links,
    intents: s.intents.filter((i) => (uid && i.userId === uid) || (i.device && devices.has(i.device)) || (i.purpose !== 'deposit' && tabIds.has(i.ref))),
  }
}

export function etagOf(v: unknown) {
  const str = JSON.stringify(v)
  let h = 2166136261
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619)
  return `${(h >>> 0).toString(36)}${str.length.toString(36)}`
}
