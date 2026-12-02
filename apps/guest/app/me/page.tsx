'use client'

import { useMemo, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { cancelBooking, currentUser, depositFor, fmtDate, fmtDateLong, fmtTime, fmtWeekday, maxParty, money, nextReward, refundDue, remote, SEATING, slotsFor, streakOf, tabTotals, tierOf, updateUser, userBookings, userSignOut, useStore, type BookResult, type Booking, type Offer, type Seating, type User } from '@resto/core'
import { useMounted, useParams, BASE } from '@/lib/web'
import { Art, EmailSignIn, Ring, Shell, Status, toast } from '@/components/ui'
import { PaySheet } from '@/components/pay'

export default function MePage() {
  const mounted = useMounted()
  const params = useParams()
  const s = useStore()
  if (!mounted || !params) return <div className="g-shell" />
  const user = currentUser(s)
  if (!user)
    return (
      <Shell>
        <section className="g-hero m-pat m-pat-doodle">
          <div className="g-hero-art"><Art name="sel" /><Art name="lassi" /></div>
          <h1>Points on every bill. A table when you want one.</h1>
          <p>Sign in with your email to see your points, offers and bills, and to book a table.</p>
        </section>
        <section className="g-card">
          <EmailSignIn onDone={() => toast('Signed in.')} />
        </section>
      </Shell>
    )
  return <Account user={user} special={params.get('special') ?? undefined} />
}

function Account({ user, special }: { user: User; special?: string }) {
  const s = useStore()
  const [name, setName] = useState('')
  const [arming, setArming] = useState('')
  const [paying, setPaying] = useState('')
  const { tier, next, toNext } = tierOf(s, user)
  const streak = streakOf(user)
  const reward = nextReward(s, user)
  const now = new Date().toISOString()
  const offers = user.offers.filter((o) => !o.usedAt && o.expiresAt > now)
  const bills = user.bills.filter((b) => b.kind === 'bill')
  const bookings = userBookings(s, user).filter((b) => b.at > now && ['held', 'requested', 'confirmed', 'arrived', 'seated'].includes(b.status))
  return (
    <Shell right={<button type="button" className="m-btn m-btn-sm m-btn-ghost" onClick={() => { userSignOut(); toast('Signed out.') }}>Sign out</button>}>
      {!user.name ? (
        <form className="g-card" onSubmit={(e) => { e.preventDefault(); if (name.trim()) updateUser({ name: name.trim() }) }}>
          <h3>What should we call you?</h3>
          <label className="g-field">
            <span>Name</span>
            <input className="m-input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            <small>It goes on your bookings.</small>
          </label>
          <button className="m-btn m-btn-ink" disabled={!name.trim()}>Save name</button>
        </form>
      ) : null}

      <div data-theme="light" className="g-light">
        <section className="g-loyal g-loyal-ring" aria-label={`${tier.name} member, ${user.points} points`}>
          <span className="m-label">{tier.name} member{user.name ? ` · ${user.name}` : ''}</span>
          <Ring value={user.points / reward.points} size={200}>
            <span className="g-points">{user.points}</span>
            <span className="g-muted m-num">/{reward.points}</span>
          </Ring>
          <span>{user.points >= reward.points ? `${reward.name} is ready. Redeem it in the app.` : `${reward.points - user.points} points to ${reward.name.toLowerCase()}`}</span>
          <small className="g-muted">{next ? `${toNext} lifetime points to ${next.name}` : 'Top tier.'}</small>
          {s.loyalty.streak.weeks > 0 ? <small className="g-muted">{streak ? `${streak}-week streak. ` : ''}Every {s.loyalty.streak.weeks} weeks in a row earns {s.loyalty.streak.bonus} points.</small> : null}
        </section>
      </div>

      <section className="g-section" aria-labelledby="offers">
        <h2 id="offers">Offers</h2>
        {offers.length ? offers.map((o) => <OfferCard key={o.id} offer={o} />) : <p className="g-muted" style={{ margin: 0 }}>No offers right now. Rewards, gifts and offers from Puzzles show up here.</p>}
      </section>

      <Book user={user} special={special} onHeld={setPaying} />

      {bookings.length > 0 && (
        <section className="g-section" aria-labelledby="bookings">
          <h2 id="bookings">Your bookings</h2>
          <div className="g-card">
            {bookings.map((b) => {
              const st = WORD[b.status]
              const back = refundDue(s, b)
              const kept = (b.deposit?.paid ?? 0) - (b.deposit?.refunded ?? 0) - back
              return (
                <div key={b.id} className="g-row">
                  <div>
                    <span>{fmtDateLong(b.at)}, {fmtTime(b.at)}</span>
                    <small>{[s.specials.find((x) => x.id === b.specialId)?.title, `${b.party} guests`, s.tables.find((t) => t.id === b.tableId) ? `table ${s.tables.find((t) => t.id === b.tableId)!.label}` : '', b.deposit?.paid ? `${money(s, b.deposit.paid)} deposit paid` : '', b.occasion].filter(Boolean).join(' · ')}</small>
                  </div>
                  <Status token={st[1]}>{st[0]}</Status>
                  {b.status === 'held' ? <button type="button" className="m-btn m-btn-sm m-btn-primary" onClick={() => setPaying(b.id)}>Pay {money(s, (b.deposit?.amount ?? 0) - (b.deposit?.paid ?? 0))}</button> : null}
                  {b.status !== 'seated' && b.status !== 'arrived' ? (
                    <button type="button" className={`m-btn m-btn-sm ${arming === b.id ? 'm-btn-danger' : 'm-btn-ghost'}`} aria-live="polite" onBlur={() => setArming('')} onClick={() => { if (arming !== b.id) return setArming(b.id); const r = cancelBooking(b.id); setArming(''); toast(r.msg, !r.ok) }}>{arming === b.id ? (kept > 0 ? `Cancel, ${money(s, kept)} kept` : 'Tap again to cancel') : 'Cancel'}</button>
                  ) : null}
                </div>
              )
            })}
          </div>
        </section>
      )}

      <PaySheet open={!!paying} onClose={() => setPaying('')} purpose="deposit" refId={paying} title="Booking deposit" onPaid={() => setTimeout(() => setPaying(''), 1600)} />

      <section className="g-section" aria-labelledby="bills">
        <h2 id="bills">Bills</h2>
        <div className="g-card">
          {bills.length ? bills.map((b) => {
            const fresh = b.receiptKey && b.closedAt && Date.now() - new Date(b.closedAt).getTime() < 30 * 86_400_000
            const body = (
              <>
                <div>
                  <span>{fmtDate(b.closedAt ?? b.openedAt)} · {b.tableLabel ? `Table ${b.tableLabel}` : 'Pickup'}</span>
                  <small>Bill #{b.billNo}{b.pointsPosted ? ` · +${b.pointsPosted} points` : ''}</small>
                </div>
                <b>{money(s, tabTotals(s, b).total)}</b>
              </>
            )
            return fresh ? <a key={b.id} className="g-row" href={`${BASE}/receipt?b=${b.id}&k=${b.receiptKey}`}>{body}</a> : <div key={b.id} className="g-row">{body}</div>
          }) : <p className="g-muted">Bills paid with your account land here.</p>}
        </div>
      </section>

      <section id="email" className="g-section" aria-labelledby="email-h" style={{ scrollMarginTop: 80 }}>
        <h2 id="email-h">Email</h2>
        <label className="g-card g-row" style={{ cursor: 'pointer' }}>
          <div>
            <span>Offer emails</span>
            <small>One a week at most. Booking emails always come.</small>
          </div>
          <input type="checkbox" role="switch" checked={user.emailOffers} style={{ width: 22, height: 22, accentColor: 'var(--accent)' }} onChange={(e) => { updateUser({ emailOffers: e.target.checked }); toast(e.target.checked ? 'Offer emails on.' : 'Offer emails off.') }} />
        </label>
      </section>
    </Shell>
  )
}

function OfferCard({ offer }: { offer: Offer }) {
  return (
    <div className="g-card">
      <span className="m-label" style={{ color: 'var(--accent-ink)' }}>{offer.source === 'gift' ? 'Gift' : offer.source === 'reward' ? 'Reward' : 'Offer'}</span>
      <h3>{offer.title}</h3>
      <p className="g-muted">{offer.body}</p>
      <div className="g-split">
        <strong className="m-num" style={{ letterSpacing: '.12em' }}>{offer.code}</strong>
        <small className="g-muted">Until {fmtDate(offer.expiresAt)}</small>
      </div>
    </div>
  )
}

const WORD: Record<Booking['status'], [string, string]> = {
  held: ['Pay deposit to confirm', 'status-reserved'],
  requested: ['Waiting to confirm', 'status-reserved'],
  confirmed: ['Confirmed', 'success'],
  arrived: ['Arrived', 'status-seated'],
  seated: ['Seated', 'status-seated'],
  completed: ['Visited', 'ink-faint'],
  cancelled: ['Cancelled', 'danger'],
  no_show: ['Missed', 'danger'],
  expired: ['Hold lapsed', 'ink-faint'],
}

function Book({ user, special, onHeld }: { user: User; special?: string; onHeld: (id: string) => void }) {
  const s = useStore()
  const sp = s.specials.find((x) => x.id === special)
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    d.setDate(d.getDate() + i)
    return d
  }), [])
  const [day, setDay] = useState(0)
  const [at, setAt] = useState('')
  const [party, setParty] = useState(user.party)
  const [seating, setSeating] = useState<Seating>(user.seating)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const all = useMemo(() => slotsFor(s, days[day]!, party, seating), [s, day, days, party, seating])
  const times = all.filter((x) => x.free).map((x) => x.at)
  const full = all.length - times.length
  const when = sp?.at ?? (times.includes(at) ? at : '')
  const deposit = depositFor(s, party)
  const submit = async () => {
    if (!user.name) return toast('Add your name first, at the top of the page.', true)
    setBusy(true)
    const r = await remote<BookResult>('bookTable', { at: when, party, seating, note: note.trim() || undefined, specialId: sp?.id })
    setBusy(false)
    toast(r.msg, !r.ok)
    if (!r.ok || !r.id) return
    setAt('')
    setNote('')
    if (r.deposit) onHeld(r.id)
  }
  return (
    <section id="book" className="g-section" aria-labelledby="book-h" style={{ scrollMarginTop: 80 }}>
      <h2 id="book-h">{sp ? sp.title : 'Book a table'}</h2>
      <div className="g-card">
        {sp ? <p className="g-muted">{fmtDateLong(sp.at)}, {fmtTime(sp.at)}. {sp.body}</p> : (
          <>
            <div className="g-field">
              <span>Day</span>
              <div className="g-inline">
                {days.map((d, i) => <button key={i} type="button" className="m-chip" aria-pressed={day === i} onClick={() => { setDay(i); setAt('') }}>{i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : `${fmtWeekday(d.toISOString())} ${d.getDate()}`}</button>)}
              </div>
            </div>
            <div className="g-field">
              <span>Time</span>
              {times.length ? <div className="g-inline">{times.map((t) => <button key={t} type="button" className="m-chip" aria-pressed={at === t} onClick={() => setAt(t)}>{fmtTime(t)}</button>)}</div> : <small>{full ? `Every table for ${party} is taken that day. Try another day, or walk in and join the waitlist.` : 'No times left that day. Pick another.'}</small>}
              {times.length && full ? <small>{full} {full === 1 ? 'time is' : 'times are'} full for {party} and hidden.</small> : null}
            </div>
          </>
        )}
        <div className="g-field">
          <span>Guests</span>
          <div className="m-stepper" role="group" aria-label="Guests">
            <button type="button" aria-label="One fewer" disabled={party <= 1} onClick={() => setParty(party - 1)}><Minus size={18} /></button>
            <output>{party}</output>
            <button type="button" aria-label="One more" disabled={party >= (sp ? 30 : maxParty(s))} onClick={() => setParty(party + 1)}><Plus size={18} /></button>
          </div>
        </div>
        <div className="g-field">
          <span>Seating</span>
          <div className="g-inline">
            {(Object.keys(SEATING) as Seating[]).map((k) => <button key={k} type="button" className="m-chip" aria-pressed={seating === k} onClick={() => setSeating(k)}>{SEATING[k]}</button>)}
          </div>
        </div>
        <label className="g-field">
          <span>Note</span>
          <input className="m-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Birthday, high chair, wheelchair access" />
        </label>
        <button type="button" className="m-btn m-btn-primary m-btn-block" disabled={!when || busy} onClick={submit}>{busy ? 'Checking the table' : deposit ? `Hold table, pay ${money(s, deposit)} deposit` : 'Book table'}</button>
        <small className="g-muted">{deposit ? `The deposit comes off your bill on the night. Free to cancel up to ${s.settings.freeCancelHours} hours before.` : 'No deposit. Pay at the table as usual.'}</small>
      </div>
    </section>
  )
}
