import { newId } from '@resto/domain'
import { act, command, device, getState } from './engine'
import { bookingMail, closeIfPaid, log, mail, money, notify, seatParty, tabTotals, type DraftLine, type Result } from './store'
import { currentUser, draftTotal, unpaidAhead } from './diner'
import { fmtDateLong, fmtTime } from './format'
import type { Booking, BookingStatus, DiningTable, Intent, IntentMethod, IntentPurpose, Line, PayMethod, Seating, State, Tab, User } from './types'

const MIN = 60_000
const nowIso = () => new Date().toISOString()
const dur = (s: State) => (s.settings.bookingMinutes || 90) * MIN

export const LIVE_BOOKING: BookingStatus[] = ['held', 'requested', 'confirmed', 'arrived', 'seated']
const holds = (b: Booking, now: number) => LIVE_BOOKING.includes(b.status) && (b.status !== 'held' || !b.holdUntil || new Date(b.holdUntil).getTime() > now)
const occupied = (t: DiningTable) => !!t.tabId || ['seated', 'ordered', 'served', 'bill_requested'].includes(t.state)

const AREA_FOR: Record<Seating, RegExp | null> = { any: null, window: /main|hall/i, quiet: /main|hall/i, outdoor: /garden|outdoor/i, rooftop: /roof/i }

export function tablesFor(s: State, party: number, seating: Seating = 'any') {
  const fit = s.tables.filter((t) => t.seats >= party)
  const snug = fit.filter((t) => t.seats <= party + 3)
  const pool = snug.length ? snug : fit
  const want = AREA_FOR[seating]
  const area = (t: DiningTable) => s.areas.find((a) => a.id === t.areaId)?.name ?? ''
  return [...pool].sort((a, b) => Number(!!want && !want.test(area(a))) - Number(!!want && !want.test(area(b))) || a.seats - b.seats || a.label.localeCompare(b.label))
}

export function freeAt(s: State, tableId: string, at: string, except?: string, now = Date.now()) {
  const t = s.tables.find((x) => x.id === tableId)
  if (!t) return false
  const start = new Date(at).getTime()
  const d = dur(s)
  for (const b of s.bookings) {
    if (b.id === except || b.tableId !== tableId || !holds(b, now) || b.status === 'seated') continue
    const bs = new Date(b.at).getTime()
    if (start < bs + d && bs < start + d) return false
  }
  if (occupied(t)) {
    const seated = t.seatedAt ? new Date(t.seatedAt).getTime() : now
    const until = Math.max(now + 15 * MIN, seated + d)
    if (start < until) return false
  }
  if (t.state === 'reserved' && t.reservedFor?.startsWith('Waitlist') && start < now + 20 * MIN) return false
  if (t.state === 'cleaning' && start < now + 5 * MIN) return false
  return true
}

export function findTable(s: State, at: string, party: number, seating: Seating = 'any', except?: string) {
  return tablesFor(s, party, seating).find((t) => freeAt(s, t.id, at, except))
}

export const maxParty = (s: State) => s.tables.reduce((a, t) => Math.max(a, t.seats), 0)

export function slotsFor(s: State, day: Date, party: number, seating: Seating = 'any') {
  const [oh, om] = s.settings.opensAt.split(':').map(Number)
  const [ch, cm] = s.settings.closesAt.split(':').map(Number)
  const t = new Date(day)
  t.setHours(oh!, om!, 0, 0)
  const end = new Date(day)
  end.setHours(ch!, cm!, 0, 0)
  end.setTime(end.getTime() - 60 * MIN)
  const out: { at: string; free: boolean }[] = []
  while (t <= end) {
    if (t.getTime() > Date.now() + 30 * MIN) {
      const at = t.toISOString()
      out.push({ at, free: !!findTable(s, at, party, seating) })
    }
    t.setTime(t.getTime() + 30 * MIN)
  }
  return out
}

export function bookingClash(s: State, tableId: string, now = Date.now()) {
  const d = dur(s)
  return s.bookings.find((b) => b.tableId === tableId && holds(b, now) && b.status !== 'seated' && new Date(b.at).getTime() < now + d && new Date(b.at).getTime() + 30 * MIN > now)
}

export const depositFor = (s: State, party: number) => (s.settings.depositPerGuest > 0 && party >= (s.settings.depositFromParty || 1) ? party * s.settings.depositPerGuest : 0)

export function refundDue(s: State, b: Booking, now = Date.now()) {
  const paid = (b.deposit?.paid ?? 0) - (b.deposit?.refunded ?? 0)
  if (paid <= 0) return 0
  return new Date(b.at).getTime() - now >= s.settings.freeCancelHours * 3_600_000 ? paid : 0
}

export type BookInput = { at: string; party: number; seating: Seating; occasion?: string; note?: string; specialId?: string }
export type BookResult = Result & { deposit?: number }

export const bookTable = command('bookTable', 'user', (input: BookInput): BookResult => {
  const s = getState()
  const u = currentUser(s)
  if (!u) return { ok: false, msg: 'Sign in to book a table.' }
  if (new Date(input.at).getTime() < Date.now() + 10 * MIN) return { ok: false, msg: 'Pick a time at least 10 minutes from now.' }
  if (input.party < 1) return { ok: false, msg: 'Add at least one guest.' }
  const sp = input.specialId ? s.specials.find((x) => x.id === input.specialId) : undefined
  let table: DiningTable | undefined
  if (sp) {
    const taken = s.bookings.filter((b) => b.specialId === sp.id && holds(b, Date.now())).reduce((a, b) => a + b.party, 0)
    if (taken + input.party > sp.seats) return { ok: false, msg: `Only ${Math.max(sp.seats - taken, 0)} seats are left for ${sp.title}.` }
  } else {
    if (input.party > maxParty(s)) return { ok: false, msg: `Our largest table seats ${maxParty(s)}. Call us and we set up the long table.` }
    table = findTable(s, input.at, input.party, input.seating)
    if (!table) return { ok: false, msg: `${fmtTime(input.at)} just filled up for ${input.party}. Pick another time.` }
  }
  const deposit = depositFor(s, input.party)
  const id = newId()
  act((d) => {
    const me = currentUser(d)!
    const notes = [input.occasion, input.seating !== 'any' ? SEAT_WORD[input.seating] : '', input.note].filter(Boolean).join('. ')
    const status: BookingStatus = deposit ? 'held' : d.settings.autoConfirm ? 'confirmed' : 'requested'
    d.bookings.push({ id, name: me.name || me.email, email: me.email, party: input.party, at: input.at, status, note: notes || undefined, userId: me.id, seating: input.seating, occasion: input.occasion, specialId: input.specialId, tableId: table?.id, createdAt: nowIso(), holdUntil: deposit ? new Date(Date.now() + d.settings.holdMinutes * MIN).toISOString() : undefined, deposit: deposit ? { amount: deposit, paid: 0, refunded: 0 } : undefined })
    if (status !== 'held') notify(d, { kind: 'system', title: `New booking, ${input.party} at ${fmtTime(input.at)}`, body: `${me.name || me.email} booked for ${fmtDateLong(input.at)}.`, href: '/bookings' })
  })
  if (!deposit) bookingMail(id)
  return { ok: true, id, deposit, msg: deposit ? `Table held for ${getState().settings.holdMinutes} minutes. Pay the deposit to confirm.` : getState().settings.autoConfirm ? 'Table booked.' : 'Booking sent. Puzzles confirms it shortly.' }
})

const SEAT_WORD: Record<Seating, string> = { any: 'Anywhere', window: 'By the window', outdoor: 'Garden', rooftop: 'Rooftop', quiet: 'Quiet corner' }

const ownBooking = (s: State, who: { kind: string; user?: User }, id: unknown) => {
  const b = s.bookings.find((x) => x.id === id)
  return b && who.kind === 'user' && b.userId === who.user?.id ? null : 'That booking is not on your account.'
}

function cancel(s: State, b: Booking, reason: string, byGuest: boolean) {
  const back = byGuest ? refundDue(s, b) : (b.deposit?.paid ?? 0) - (b.deposit?.refunded ?? 0)
  b.status = 'cancelled'
  b.cancelledAt = nowIso()
  b.cancelReason = reason
  if (b.deposit && b.deposit.paid > 0) {
    if (back > 0) {
      b.deposit.refunded += back
      const it = s.intents.find((x) => x.id === b.deposit!.intentId)
      if (it) Object.assign(it, { status: 'refunded', refunded: (it.refunded ?? 0) + back })
    } else b.deposit.kept = true
  }
  const t = s.tables.find((x) => x.id === b.tableId)
  if (t && t.state === 'reserved' && t.reservedFor?.includes(b.name)) Object.assign(t, { state: 'free', reservedFor: undefined })
  return back
}

export const cancelBooking = command('cancelBooking', 'user', (id: string): Result => {
  const s = getState()
  const b = s.bookings.find((x) => x.id === id)
  if (!b || !LIVE_BOOKING.includes(b.status) || b.status === 'seated') return { ok: false, msg: 'This booking can no longer be cancelled.' }
  let back = 0
  act((d) => {
    const x = d.bookings.find((y) => y.id === id)!
    back = cancel(d, x, 'Cancelled by the guest', true)
    notify(d, { kind: 'system', title: `Booking cancelled, ${x.party} at ${fmtTime(x.at)}`, body: `${x.name} cancelled ${fmtDateLong(x.at)}.`, href: '/bookings' })
  })
  bookingMail(id)
  const kept = (b.deposit?.paid ?? 0) - (b.deposit?.refunded ?? 0) - back
  return { ok: true, msg: back ? `Booking cancelled. ${money(s, back)} is on its way back to you.` : kept > 0 ? `Booking cancelled. The ${money(s, kept)} deposit is kept, as it was inside ${s.settings.freeCancelHours} hours.` : 'Booking cancelled.' }
}, (s, who, args) => ownBooking(s, who as { kind: string; user?: User }, args[0]))

export const changeBooking = command('changeBooking', 'user', (id: string, patch: { at?: string; party?: number; note?: string }): Result => {
  const s = getState()
  const b = s.bookings.find((x) => x.id === id)
  if (!b || !['held', 'requested', 'confirmed'].includes(b.status)) return { ok: false, msg: 'This booking can no longer be changed.' }
  const at = patch.at ?? b.at
  const party = patch.party ?? b.party
  if (new Date(at).getTime() < Date.now() + 10 * MIN) return { ok: false, msg: 'Pick a time at least 10 minutes from now.' }
  const keep = b.tableId && s.tables.find((t) => t.id === b.tableId && t.seats >= party) && freeAt(s, b.tableId, at, b.id) ? s.tables.find((t) => t.id === b.tableId) : undefined
  const table = b.specialId ? undefined : keep ?? findTable(s, at, party, b.seating ?? 'any', b.id)
  if (!b.specialId && !table) return { ok: false, msg: `${fmtTime(at)} is full for ${party}. Pick another time.` }
  act((d) => {
    const x = d.bookings.find((y) => y.id === id)!
    Object.assign(x, { at, party, tableId: table?.id ?? x.tableId, note: patch.note ?? x.note })
    if (x.deposit) x.deposit.amount = Math.max(x.deposit.paid, depositFor(d, party))
    notify(d, { kind: 'system', title: `Booking changed, ${party} at ${fmtTime(at)}`, body: `${x.name} moved to ${fmtDateLong(at)}.`, href: '/bookings' })
  })
  bookingMail(id)
  return { ok: true, msg: `Booking moved to ${fmtDateLong(at)}, ${fmtTime(at)}.` }
}, (s, who, args) => ownBooking(s, who as { kind: string; user?: User }, args[0]))

export const setPreorder = command('setPreorder', 'user', (id: string, lines: { itemId: string; qty: number }[]) => act((s) => {
  const b = s.bookings.find((x) => x.id === id)
  if (b) b.preorder = lines
}), (s, who, args) => ownBooking(s, who as { kind: string; user?: User }, args[0]))

export const setBookingStatus = command('setBookingStatus', 'floor', (id: string, status: BookingStatus, reason?: string): Result => {
  const s = getState()
  const b = s.bookings.find((x) => x.id === id)
  if (!b) return { ok: false, msg: 'That booking is gone.' }
  let back = 0
  act((d) => {
    const x = d.bookings.find((y) => y.id === id)!
    if (status === 'cancelled') back = cancel(d, x, reason || 'Cancelled by Puzzles', false)
    else if (status === 'no_show') {
      x.status = 'no_show'
      if (x.deposit && x.deposit.paid > x.deposit.refunded) x.deposit.kept = true
      const t = d.tables.find((y) => y.id === x.tableId)
      if (t && t.state === 'reserved') Object.assign(t, { state: 'free', reservedFor: undefined })
    } else if (status === 'arrived') Object.assign(x, { status, arrivedAt: nowIso() })
    else x.status = status
    log(d, `booking.${status}`, x.name, `${x.party} guests`, reason)
  })
  bookingMail(id)
  return { ok: true, msg: status === 'cancelled' && back ? `Booking cancelled. ${money(s, back)} refunded.` : 'Booking updated.' }
})

export const assignTable = command('assignTable', 'floor', (id: string, tableId: string): Result => {
  const s = getState()
  const b = s.bookings.find((x) => x.id === id)
  const t = s.tables.find((x) => x.id === tableId)
  if (!b || !t) return { ok: false, msg: 'That booking or table is gone.' }
  if (t.seats < b.party) return { ok: false, msg: `Table ${t.label} seats ${t.seats}. This party is ${b.party}.` }
  if (!freeAt(s, tableId, b.at, b.id)) return { ok: false, msg: `Table ${t.label} is taken at ${fmtTime(b.at)}.` }
  act((d) => {
    const x = d.bookings.find((y) => y.id === id)!
    x.tableId = tableId
    log(d, 'booking.table', x.name, `Table ${t.label}`)
  })
  return { ok: true, msg: `${b.name} is on table ${t.label}.` }
})

function linkPhone(s: State, userId: string | undefined, tab: Tab) {
  if (!userId || !tab.tableId) return
  const device = `user:${userId}`
  s.guestLinks = s.guestLinks.filter((l) => l.device !== device)
  s.guestLinks.push({ device, tableId: tab.tableId, tabId: tab.id, attempts: 0, at: nowIso() })
  tab.userId ??= userId
}

const methodOf = (m?: IntentMethod): PayMethod => (m === 'card' ? 'card' : 'qr')

export const seatBooking = command('seatBooking', 'floor', (id: string, tableId?: string): Result => {
  const s = getState()
  const b = s.bookings.find((x) => x.id === id)
  if (!b || !['requested', 'confirmed', 'arrived'].includes(b.status)) return { ok: false, msg: 'This booking cannot be seated.' }
  const t = s.tables.find((x) => x.id === (tableId ?? b.tableId)) ?? tablesFor(s, b.party).find((x) => !occupied(x) && x.state !== 'cleaning')
  if (!t) return { ok: false, msg: 'No free table fits this party. Pick one on the floor.' }
  if (occupied(t)) return { ok: false, msg: `Table ${t.label} still has guests. Pick another.` }
  act((d) => {
    const x = d.bookings.find((y) => y.id === id)!
    const tt = d.tables.find((y) => y.id === t.id)!
    const tab = seatParty(d, tt, x.party, { bookingId: x.id, userId: x.userId, name: x.name })
    const paid = (x.deposit?.paid ?? 0) - (x.deposit?.refunded ?? 0)
    if (paid > 0) {
      const it = d.intents.find((y) => y.id === x.deposit!.intentId)
      tab.payments.push({ id: newId(), method: methodOf(it?.method), amount: paid, at: nowIso(), by: 'Deposit', ref: `Booking deposit`, intentId: it?.id })
    }
    if (x.preorder?.length) {
      const at = nowIso()
      tab.lines.push(...x.preorder.map((p): Line | null => {
        const m = d.menu.find((y) => y.id === p.itemId)
        return m ? { id: newId(), itemId: m.id, name: m.name, qty: p.qty, price: m.price, state: 'sent', origin: { kind: 'guest', device: 'Pre-order' }, at, course: 1 } : null
      }).filter((l): l is Line => !!l))
      tt.state = 'ordered'
    }
    Object.assign(x, { status: 'seated', seatedAt: nowIso(), tabId: tab.id, tableId: tt.id, arrivedAt: x.arrivedAt ?? nowIso() })
    linkPhone(d, x.userId, tab)
    log(d, 'booking.seated', x.name, `Table ${tt.label}, ${x.party} guests`)
  })
  return { ok: true, msg: `${b.name} seated at table ${t.label}.${b.preorder?.length ? ' Pre-order sent to the kitchen.' : ''}` }
})

export function quoteFor(s: State, party: number, ahead = s.waitlist.filter((w) => w.status === 'waiting').length) {
  const now = Date.now()
  const fits = tablesFor(s, party)
  if (!fits.length) return 60
  const free = fits.filter((t) => !occupied(t) && t.state !== 'reserved' && freeAt(s, t.id, new Date(now).toISOString()))
  if (free.length > ahead) return 0
  const d = dur(s)
  const frees = fits.filter(occupied).map((t) => Math.max(5 * MIN, (t.seatedAt ? new Date(t.seatedAt).getTime() : now) + d - now)).sort((a, b) => a - b)
  const k = Math.max(0, ahead - free.length)
  const ms = frees[k] ?? (frees.length ? frees[frees.length - 1]! + Math.ceil((k - frees.length + 1) / Math.max(frees.length, 1)) * d : d)
  return Math.max(5, Math.ceil(ms / MIN / 5) * 5)
}

export const joinWait = command('joinWait', 'user', (party: number): Result => {
  const s = getState()
  const u = currentUser(s)
  if (!u) return { ok: false, msg: 'Sign in to join the waitlist.' }
  if (s.waitlist.some((w) => w.userId === u.id && (w.status === 'waiting' || w.status === 'notified'))) return { ok: false, msg: 'You are already on the waitlist.' }
  if (party > maxParty(s)) return { ok: false, msg: `Our largest table seats ${maxParty(s)}. Call us for a bigger group.` }
  const quoted = quoteFor(s, party)
  act((d) => {
    const me = currentUser(d)!
    d.waitlist.push({ id: newId(), name: me.name || me.email, party, joinedAt: nowIso(), quoted, status: 'waiting', userId: me.id })
    notify(d, { kind: 'request', title: `${me.name || 'A guest'} joined the waitlist`, body: `Party of ${party}. Quoted about ${quoted} minutes.`, href: '/bookings' })
  })
  return { ok: true, msg: quoted ? `You are on the waitlist. About ${quoted} minutes.` : 'You are on the waitlist. A table is free now, head to the host stand.' }
})

export const leaveWait = command('leaveWait', 'user', (id: string) => act((s) => {
  const w = s.waitlist.find((x) => x.id === id)
  if (!w) return
  releaseWaitTable(s, w.tableId)
  w.status = 'left'
}), (s, who, args) => {
  const w = s.waitlist.find((x) => x.id === args[0])
  return w && who.kind === 'user' && w.userId === who.user.id ? null : 'That spot is not yours.'
})

function releaseWaitTable(s: State, tableId?: string) {
  const t = s.tables.find((x) => x.id === tableId)
  if (t && t.state === 'reserved' && t.reservedFor?.startsWith('Waitlist')) Object.assign(t, { state: 'free', reservedFor: undefined })
}

export const addWait = command('addWait', 'floor', (name: string, party: number, quoted?: number, phone?: string) => act((s) => {
  const q = quoted ?? quoteFor(s, party)
  s.waitlist.push({ id: newId(), name, party, quoted: q, joinedAt: nowIso(), status: 'waiting', phone })
  log(s, 'waitlist.add', name, `${party} guests, ${q} min`)
}))

export const notifyWait = command('notifyWait', 'floor', (id: string, tableId?: string): Result => {
  const s = getState()
  const w = s.waitlist.find((x) => x.id === id)
  if (!w) return { ok: false, msg: 'That party left the waitlist.' }
  const t = tableId ? s.tables.find((x) => x.id === tableId) : undefined
  if (t && occupied(t)) return { ok: false, msg: `Table ${t.label} still has guests.` }
  act((d) => {
    const x = d.waitlist.find((y) => y.id === id)!
    releaseWaitTable(d, x.tableId)
    Object.assign(x, { status: 'notified', notifiedAt: nowIso(), tableId: t?.id })
    const tt = d.tables.find((y) => y.id === t?.id)
    if (tt) Object.assign(tt, { state: 'reserved', reservedFor: `Waitlist: ${x.name}` })
    log(d, 'waitlist.notify', x.name, t ? `Table ${t.label}` : undefined)
  })
  const u = w.userId ? s.users.find((x) => x.id === w.userId) : undefined
  if (u) mail({ kind: 'waitlist', to: u.email, name: u.name, table: t?.label }, () => `Table-ready email sent to ${u.name || u.email}.`)
  return { ok: true, msg: `${w.name} told their table${t ? ` (${t.label})` : ''} is ready.` }
})

export const seatWait = command('seatWait', 'floor', (id: string, tableId?: string): Result => {
  const s = getState()
  const w = s.waitlist.find((x) => x.id === id)
  if (!w) return { ok: false, msg: 'That party left the waitlist.' }
  const t = s.tables.find((x) => x.id === (tableId ?? w.tableId)) ?? tablesFor(s, w.party).find((x) => !occupied(x) && (x.state === 'free' || x.reservedFor === `Waitlist: ${w.name}`))
  if (!t) return { ok: false, msg: 'No free table fits this party yet.' }
  if (occupied(t)) return { ok: false, msg: `Table ${t.label} still has guests.` }
  act((d) => {
    const x = d.waitlist.find((y) => y.id === id)!
    const tt = d.tables.find((y) => y.id === t.id)!
    const tab = seatParty(d, tt, x.party, { userId: x.userId, name: x.name })
    Object.assign(x, { status: 'seated', seatedAt: nowIso(), tableId: tt.id })
    linkPhone(d, x.userId, tab)
    log(d, 'waitlist.seat', x.name, `Table ${tt.label}`)
  })
  return { ok: true, msg: `${w.name} seated at table ${t.label}.` }
})

export const setWaitStatus = command('setWaitStatus', 'floor', (id: string, status: 'waiting' | 'left') => act((s) => {
  const w = s.waitlist.find((x) => x.id === id)
  if (!w) return
  if (status === 'left') releaseWaitTable(s, w.tableId)
  w.status = status
  if (status === 'waiting') Object.assign(w, { notifiedAt: undefined, tableId: undefined })
}))

export const addBooking = command('addBooking', 'floor', (b: Omit<Booking, 'id'>): Result => {
  const s = getState()
  const table = b.tableId ? s.tables.find((t) => t.id === b.tableId) : findTable(s, b.at, b.party)
  if (b.tableId && table && !freeAt(s, table.id, b.at)) return { ok: false, msg: `Table ${table.label} is taken at ${fmtTime(b.at)}.` }
  const id = newId()
  act((d) => {
    d.bookings.push({ ...b, id, tableId: table?.id, createdAt: nowIso() })
    log(d, 'booking.add', b.name, `${b.party} guests`)
  })
  return { ok: true, id, msg: table ? `Booked on table ${table.label}.` : 'Booked. No table fits yet, assign one later.' }
})

export const pickupOrder = command('pickupOrder', 'user', (lines: DraftLine[], pickupAt: string): Result => {
  const s = getState()
  const u = currentUser(s)
  if (!u) return { ok: false, msg: 'Sign in to order ahead.' }
  if (!lines.length) return { ok: false, msg: 'Your bag is empty.' }
  const gone = lines.map((l) => s.menu.find((m) => m.id === l.itemId)).filter((m) => !m?.available)
  if (gone.length) return { ok: false, msg: `${gone.map((m) => m?.name ?? 'An item').join(', ')} just sold out. Remove it to order.` }
  const total = draftTotal(s, lines)
  if (unpaidAhead(s, u) + total > s.settings.orderAheadCap) return { ok: false, msg: `Unpaid pickup orders are capped at ${money(s, s.settings.orderAheadCap)}. Pay ahead, or collect your current order first.` }
  const lead = s.settings.pickupLeadMin * MIN
  const later = new Date(pickupAt).getTime() - Date.now() > lead
  const id = newId()
  let no = 0
  act((d) => {
    const me = currentUser(d)!
    const at = nowIso()
    const ls: Line[] = lines.map((l) => {
      const m = d.menu.find((x) => x.id === l.itemId)!
      return { id: newId(), itemId: m.id, name: m.name, qty: l.qty, price: m.price + l.extra, mods: l.mods, note: l.note, course: 1, state: later ? 'held' : 'sent', origin: { kind: 'guest', device: 'Puzzles app' }, at }
    })
    const tab: Tab = { id, no: d.nextOrderNo++, kind: 'bill', channel: 'takeaway', guests: 1, name: me.name || me.email, openedAt: at, lines: ls, payments: [], status: 'open', createdBy: 'App', userId: me.id, pickupAt }
    d.tabs.push(tab)
    no = tab.no
    notify(d, { kind: 'system', title: `Pickup #${tab.no} for ${fmtTime(pickupAt)}`, body: `${me.name || 'A guest'} ordered ${ls.reduce((a, l) => a + l.qty, 0)} items ahead.`, href: '/orders' })
  })
  return { ok: true, id, msg: later ? `Order #${no} is in. The kitchen starts it ${s.settings.pickupLeadMin} minutes before ${fmtTime(pickupAt)}.` : `Order #${no} is in. The kitchen has it now.` }
})

export const releasesAt = (s: State, tab: Tab) => (tab.pickupAt ? new Date(new Date(tab.pickupAt).getTime() - s.settings.pickupLeadMin * MIN).toISOString() : undefined)

export function intentAmount(s: State, purpose: IntentPurpose, ref: string) {
  if (purpose === 'deposit') {
    const b = s.bookings.find((x) => x.id === ref)
    return b?.deposit ? Math.max(b.deposit.amount - b.deposit.paid, 0) : 0
  }
  const tab = s.tabs.find((x) => x.id === ref)
  if (!tab) return 0
  const open = s.intents.filter((i) => i.ref === ref && i.status === 'processing').reduce((a, i) => a + i.amount, 0)
  return Math.max(tabTotals(s, tab).due - open, 0)
}

function canPay(s: State, who: { kind: string; device: string; user?: User; person?: unknown }, purpose: IntentPurpose, ref: string) {
  if (who.kind === 'staff') return null
  const uid = who.kind === 'user' ? who.user!.id : undefined
  if (purpose === 'deposit') return s.bookings.some((b) => b.id === ref && b.userId && b.userId === uid) ? null : 'That booking is not on your account.'
  const tab = s.tabs.find((x) => x.id === ref)
  if (!tab) return 'That bill is closed.'
  if (uid && tab.userId === uid) return null
  const devices = [who.device, uid ? `user:${uid}` : ''].filter(Boolean)
  return s.guestLinks.some((l) => devices.includes(l.device) && l.tabId === tab.id) ? null : 'Join the table first to pay this bill.'
}

export const createIntent = command('createIntent', 'guest', (purpose: IntentPurpose, ref: string, opts: { amount?: number; tip?: number } = {}): Result & { amount?: number } => {
  const s = getState()
  const due = intentAmount(s, purpose, ref)
  if (purpose === 'deposit') {
    const b = s.bookings.find((x) => x.id === ref)
    if (!b || b.status !== 'held') return { ok: false, msg: 'This hold expired. Book the table again.' }
  }
  const amount = purpose === 'bill' && opts.amount ? Math.min(Math.round(opts.amount), due) : due
  if (amount <= 0) return { ok: false, msg: 'Nothing is left to pay.' }
  const tip = Math.max(0, Math.round(opts.tip ?? 0))
  const id = newId()
  act((d) => {
    d.intents.forEach((i) => i.ref === ref && i.purpose === purpose && i.status === 'pending' && (i.status = 'cancelled'))
    const u = currentUser(d)
    d.intents.unshift({ id, purpose, ref, amount, tip, status: 'pending', createdAt: nowIso(), expiresAt: new Date(Date.now() + 10 * MIN).toISOString(), userId: u?.id, device: device(), payer: u?.name || undefined })
    if (d.intents.length > 400) d.intents.length = 400
  })
  return { ok: true, id, amount, msg: '' }
}, (s, who, args) => canPay(s, who as never, args[0] as IntentPurpose, String(args[1])))

const TEST_CARDS: Record<string, 'ok' | 'declined' | 'otp'> = {
  '4242424242424242': 'ok',
  '5555555555554444': 'ok',
  '4000000000000002': 'declined',
  '4000000000003220': 'otp',
}

export function cardCheck(number: string) {
  const n = number.replace(/\D/g, '')
  if (n.length < 13 || n.length > 19) return { ok: false as const, msg: 'Card numbers have 13 to 19 digits.' }
  let sum = 0
  for (let i = 0; i < n.length; i++) {
    let d = Number(n[n.length - 1 - i])
    if (i % 2) {
      d *= 2
      if (d > 9) d -= 9
    }
    sum += d
  }
  if (sum % 10) return { ok: false as const, msg: 'That card number is not valid. Check the digits.' }
  const outcome = TEST_CARDS[n]
  if (!outcome) return { ok: false as const, msg: 'This is a demo. Use a test card, like 4242 4242 4242 4242.' }
  return { ok: true as const, outcome, last4: n.slice(-4), brand: n.startsWith('4') ? 'Visa' : 'Mastercard' }
}

export const payIntent = command('payIntent', 'guest', (id: string, method: IntentMethod, card?: { number: string; otp?: string }): Result & { otp?: boolean } => {
  const s = getState()
  const it = s.intents.find((x) => x.id === id)
  if (!it) return { ok: false, msg: 'This payment is gone. Start again.' }
  if (it.status !== 'pending') return { ok: false, msg: it.status === 'succeeded' ? 'This payment already went through.' : 'This payment expired. Start again.' }
  if (new Date(it.expiresAt).getTime() < Date.now()) return { ok: false, msg: 'This payment expired. Start again.' }
  let c: ReturnType<typeof cardCheck> | undefined
  if (method === 'card') {
    c = cardCheck(card?.number ?? '')
    if (!c.ok) return { ok: false, msg: c.msg }
    if (c.outcome === 'otp' && !card?.otp) return { ok: false, otp: true, msg: 'Your bank sent a code. Enter it to finish.' }
    if (c.outcome === 'otp' && card?.otp !== '123456') return { ok: false, otp: true, msg: 'That code does not match. The demo code is 123456.' }
  }
  act((d) => {
    const x = d.intents.find((y) => y.id === id)!
    x.method = method
    x.status = 'processing'
    x.settleAt = new Date(Date.now() + (method === 'card' ? 1800 : 1200)).toISOString()
    if (c?.ok) x.card = { brand: c.brand, last4: c.last4, outcome: c.outcome }
  })
  return { ok: true, msg: 'Payment sent to the bank.' }
})

export const cancelIntent = command('cancelIntent', 'guest', (id: string) => act((s) => {
  const x = s.intents.find((y) => y.id === id)
  if (x && x.status === 'pending') x.status = 'cancelled'
}))

export const declineIntent = command('declineIntent', 'guest', (id: string) => act((s) => {
  const x = s.intents.find((y) => y.id === id)
  if (x && x.status === 'pending') Object.assign(x, { status: 'failed', failure: 'Declined in the bank app.' })
}))

function settle(s: State, it: Intent) {
  if (it.card?.outcome === 'declined') {
    Object.assign(it, { status: 'failed', failure: 'The bank declined this card.', settledAt: nowIso() })
    return
  }
  it.status = 'succeeded'
  it.settledAt = nowIso()
  const label = it.method === 'card' ? `${it.card?.brand ?? 'Card'} ${it.card?.last4 ?? ''}`.trim() : 'UPI'
  if (it.purpose === 'deposit') {
    const b = s.bookings.find((x) => x.id === it.ref)
    if (!b) return
    b.deposit = { amount: b.deposit?.amount ?? it.amount, paid: (b.deposit?.paid ?? 0) + it.amount, refunded: b.deposit?.refunded ?? 0, intentId: it.id }
    if (b.status === 'held' || b.status === 'expired') {
      const free = !b.tableId || freeAt(s, b.tableId, b.at, b.id)
      const t = free ? undefined : findTable(s, b.at, b.party, b.seating ?? 'any', b.id)
      if (!free && t) b.tableId = t.id
      b.status = s.settings.autoConfirm ? 'confirmed' : 'requested'
      b.holdUntil = undefined
    }
    notify(s, { kind: 'cash', title: `Deposit paid, ${money(s, it.amount)}`, body: `${b.name}, ${b.party} at ${fmtTime(b.at)} on ${fmtDateLong(b.at)}. Paid by ${label}.`, href: '/bookings' })
    log(s, 'booking.deposit', b.name, `${money(s, it.amount)} by ${label}`)
    return
  }
  const tab = s.tabs.find((x) => x.id === it.ref)
  if (!tab) return
  tab.payments.push({ id: newId(), method: methodOf(it.method), amount: it.amount, tip: it.tip || undefined, at: nowIso(), by: it.payer ? `${it.payer.split(' ')[0]} (app)` : 'Guest app', ref: `${label} · ${it.id.slice(-6).toUpperCase()}`, intentId: it.id })
  const closed = closeIfPaid(s, tab)
  const where = tab.tableLabel ? `Table ${tab.tableLabel}` : `Pickup #${tab.no}`
  notify(s, { kind: 'cash', title: `${where} paid ${money(s, it.amount)} in the app`, body: `${label}${it.tip ? `, plus ${money(s, it.tip)} tip` : ''}. ${closed ? 'The bill is settled.' : tab.paidAhead ? 'Paid ahead. Hand it over when ready.' : `${money(s, tabTotals(s, tab).due)} still due.`}`, href: '/orders' })
  log(s, 'payment.app', `Bill #${tab.billNo ?? tab.no}`, `${label} ${money(s, it.amount)}${it.tip ? ` + tip ${money(s, it.tip)}` : ''}`)
}

export const tick = command('tick', 'server', () => {
  const now = Date.now()
  act((s) => {
    for (const it of s.intents) {
      if (it.status === 'processing' && (!it.settleAt || new Date(it.settleAt).getTime() <= now)) settle(s, it)
      else if (it.status === 'pending' && new Date(it.expiresAt).getTime() < now) it.status = 'expired'
    }
    for (const b of s.bookings) {
      if (b.status === 'held' && b.holdUntil && new Date(b.holdUntil).getTime() < now) {
        b.status = 'expired'
        b.cancelReason = 'The deposit was not paid in time.'
      }
      const at = new Date(b.at).getTime()
      if ((b.status === 'confirmed' || b.status === 'requested') && now > at + s.settings.noShowGraceMin * MIN) {
        b.status = 'no_show'
        if (b.deposit && b.deposit.paid > b.deposit.refunded) b.deposit.kept = true
        notify(s, { kind: 'system', title: `${b.name} did not arrive`, body: `Marked as a no-show ${s.settings.noShowGraceMin} minutes after ${fmtTime(b.at)}.${b.deposit?.kept ? ` The ${money(s, b.deposit.paid - b.deposit.refunded)} deposit is kept.` : ''}`, href: '/bookings' })
      }
      const t = b.tableId ? s.tables.find((x) => x.id === b.tableId) : undefined
      if (t && (b.status === 'confirmed' || b.status === 'arrived' || b.status === 'requested') && at - now < 30 * MIN && at - now > -s.settings.noShowGraceMin * MIN && t.state === 'free') Object.assign(t, { state: 'reserved', reservedFor: `${b.name}, ${fmtTime(b.at)}` })
      if (t && t.state === 'reserved' && t.reservedFor?.startsWith(`${b.name}, `) && !['confirmed', 'arrived', 'requested'].includes(b.status)) Object.assign(t, { state: 'free', reservedFor: undefined })
    }
    for (const tab of s.tabs) {
      if (!tab.pickupAt || tab.status === 'paid' || tab.status === 'voided') continue
      if (new Date(tab.pickupAt).getTime() - s.settings.pickupLeadMin * MIN <= now && tab.lines.some((l) => l.state === 'held')) {
        tab.lines.forEach((l) => l.state === 'held' && (l.state = 'sent'))
        log(s, 'order.release', `Pickup #${tab.no}`, `Sent to the kitchen for ${fmtTime(tab.pickupAt)}`)
      }
    }
    const stale = s.guestLinks.filter((l) => now - new Date(l.at).getTime() > 86_400_000 && !s.tables.some((t) => t.tabId && t.tabId === l.tabId))
    if (stale.length) s.guestLinks = s.guestLinks.filter((l) => !stale.includes(l))
    for (const w of s.waitlist) {
      if (w.status === 'notified' && w.notifiedAt && now - new Date(w.notifiedAt).getTime() > (s.settings.waitReadyMin + 5) * MIN && !s.notices.some((n) => n.href === '/bookings' && n.title === `${w.name} has not come back`)) {
        notify(s, { kind: 'request', title: `${w.name} has not come back`, body: `Told their table was ready ${Math.round((now - new Date(w.notifiedAt).getTime()) / MIN)} minutes ago. Seat the next party or keep holding.`, href: '/bookings' })
      }
    }
  })
})

export function heldFor(s: State, t: DiningTable) {
  const w = s.waitlist.find((x) => x.tableId === t.id && x.status === 'notified')
  if (w) return { kind: 'wait' as const, id: w.id, name: w.name, party: w.party }
  const now = Date.now()
  const b = s.bookings
    .filter((x) => x.tableId === t.id && ['requested', 'confirmed', 'arrived'].includes(x.status))
    .sort((a, c) => Math.abs(new Date(a.at).getTime() - now) - Math.abs(new Date(c.at).getTime() - now))[0]
  return b ? { kind: 'booking' as const, id: b.id, name: b.name, party: b.party } : undefined
}

export function seatHeldParty(s: State, t: DiningTable): Result {
  const h = heldFor(s, t)
  if (!h) return { ok: false, msg: `Nobody is booked on table ${t.label}. Release the hold, then open it.` }
  return h.kind === 'wait' ? seatWait(h.id, t.id) : seatBooking(h.id, t.id)
}

export const userBookingsLive = (s: State, u: User) => s.bookings.filter((b) => b.userId === u.id && b.status !== 'expired').sort((a, b) => a.at.localeCompare(b.at))
export const bookingTable = (s: State, b: Booking) => s.tables.find((t) => t.id === b.tableId)
export const intentFor = (s: State, id?: string) => s.intents.find((i) => i.id === id)
export { draftTotal }
