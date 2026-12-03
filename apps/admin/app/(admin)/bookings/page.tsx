'use client'

import { useEffect, useState } from 'react'
import { Plus, Bell, Check, Users } from 'lucide-react'
import { dayKey, useStore, setBookingStatus, addBooking, setWaitStatus, addWait, assignTable, seatBooking, notifyWait, seatWait, freeAt, quoteFor, tablesFor, money } from '@resto/core'
import { fmtTime, fmtDateLong, daysFrom, mins } from '@resto/core'
import { PageHead, Button, Status, Empty, Dialog, Field, Tabs, toast, tone } from '@/components/ui'
import type { Booking, State, WaitParty } from '@resto/core'

const say = (r: { ok: boolean; msg: string }) => toast(r.msg, { tone: r.ok ? 'success' : 'danger' })
const DIM: Booking['status'][] = ['cancelled', 'no_show', 'expired', 'completed']
const openTables = (s: State, party: number, at?: string) => tablesFor(s, party).filter((t) => !t.tabId && t.state !== 'cleaning' && (!at || freeAt(s, t.id, at)))
function deposit(s: State, b: Booking) {
  const d = b.deposit
  if (!d) return null
  const net = d.paid - d.refunded
  if (d.refunded) return `${money(s, d.refunded)} refunded`
  if (d.kept && net) return `${money(s, net)} kept`
  return net ? `${money(s, net)} paid` : `${money(s, d.amount)} due`
}

const ST: Record<Booking['status'], [string, string]> = {
  held: ['Awaiting deposit', tone.butter],
  completed: ['Done', tone.muted],
  expired: ['Hold lapsed', tone.muted],
  requested: ['Requested', tone.butter],
  confirmed: ['Confirmed', tone.sky],
  arrived: ['Arrived', tone.accent],
  seated: ['Seated', tone.success],
  cancelled: ['Cancelled', tone.muted],
  no_show: ['No-show', tone.danger],
}

export default function Bookings() {
  const s = useStore()
  const [view, setView] = useState<'today' | 'upcoming' | 'waitlist'>('today')
  const [add, setAdd] = useState(false)
  const [wait, setWait] = useState(false)
  const today = s.bookings.filter((b) => daysFrom(b.at) === 0 && b.status !== 'expired').sort((a, b) => a.at.localeCompare(b.at))
  const upcoming = s.bookings.filter((b) => daysFrom(b.at) > 0 && b.status !== 'expired').sort((a, b) => a.at.localeCompare(b.at))
  const waiting = s.waitlist.filter((w) => w.status === 'waiting' || w.status === 'notified')
  const list = view === 'today' ? today : upcoming
  const covers = today.filter((b) => !DIM.includes(b.status)).reduce((a, b) => a + b.party, 0)

  return (
    <div className="a-page">
      <PageHead
        title="Bookings"
        sub={`${today.length} bookings today for ${covers} guests, and ${waiting.length} parties waiting for a table.`}
        actions={
          <>
            <Button icon={<Users />} onClick={() => setWait(true)}>
              Add walk-in to waitlist
            </Button>
            <Button variant="primary" icon={<Plus />} onClick={() => setAdd(true)}>
              New booking
            </Button>
          </>
        }
      />
      <Tabs label="Bookings" value={view} onChange={setView} items={[{ value: 'today', label: 'Today', count: today.length }, { value: 'upcoming', label: 'Upcoming', count: upcoming.length }, { value: 'waitlist', label: 'Waitlist', count: waiting.length }]} />

      {view !== 'waitlist' ? (
        <div className="a-card is-flush">
          {list.length === 0 ? (
            <Empty art="bell" title={view === 'today' ? 'No bookings today.' : 'Nothing booked ahead.'} body="Guests book from Puzzles' page. You can also add phone bookings here." />
          ) : (
            <div className="a-table-wrap">
              <table className="a-table">
                <thead>
                  <tr>
                    <th>Guest</th>
                    <th>{view === 'today' ? 'Time' : 'Date'}</th>
                    <th className="is-num">Party</th>
                    <th>Table</th>
                    <th>Deposit</th>
                    <th>Status</th>
                    <th className="is-actions"><span className="a-sr">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((b) => (
                    <tr key={b.id} className={DIM.includes(b.status) ? 'is-muted' : ''}>
                      <td>
                        <div className="a-cell-main">
                          <strong>{b.name}</strong>
                          <span>{b.note ?? b.email}</span>
                        </div>
                      </td>
                      <td className="a-num">{view === 'today' ? fmtTime(b.at) : `${fmtDateLong(b.at)} · ${fmtTime(b.at)}`}</td>
                      <td className="is-num">{b.party}</td>
                      <td>
                        {['requested', 'confirmed', 'arrived'].includes(b.status) ? (
                          <select className="a-select" aria-label={`Table for ${b.name}`} value={b.tableId ?? ''} onChange={(e) => e.target.value && say(assignTable(b.id, e.target.value))}>
                            <option value="">Pick a table</option>
                            {b.tableId && !openTables(s, b.party, view === 'today' ? undefined : b.at).some((t) => t.id === b.tableId) ? <option value={b.tableId}>Table {s.tables.find((t) => t.id === b.tableId)?.label}</option> : null}
                            {openTables(s, b.party, view === 'today' ? undefined : b.at).map((t) => <option key={t.id} value={t.id}>Table {t.label} · {t.seats} seats</option>)}
                          </select>
                        ) : b.tableId ? `Table ${s.tables.find((t) => t.id === b.tableId)?.label}` : <span className="a-faint">None</span>}
                      </td>
                      <td className="a-num">{deposit(s, b) ?? <span className="a-faint">None</span>}{b.preorder?.length ? <span className="a-faint"> · {b.preorder.reduce((a, p) => a + p.qty, 0)} pre-ordered</span> : null}</td>
                      <td>
                        <Status c={ST[b.status][1]}>{ST[b.status][0]}</Status>
                      </td>
                      <td className="is-actions">
                        {b.status === 'requested' && (
                          <Button size="xs" icon={<Check />} onClick={() => say(setBookingStatus(b.id, 'confirmed'))}>
                            Confirm
                          </Button>
                        )}
                        {b.status === 'confirmed' && view === 'today' && (
                          <Button size="xs" onClick={() => say(setBookingStatus(b.id, 'arrived'))}>
                            Arrived
                          </Button>
                        )}
                        {['requested', 'confirmed', 'arrived'].includes(b.status) && view === 'today' && (
                          <Button size="xs" variant="primary" onClick={() => say(seatBooking(b.id))}>
                            Seat
                          </Button>
                        )}
                        {['held', 'requested', 'confirmed', 'arrived'].includes(b.status) && (
                          <Button size="xs" variant="ghost" onClick={() => say(setBookingStatus(b.id, 'cancelled'))}>
                            Cancel
                          </Button>
                        )}
                        {b.status === 'confirmed' && view === 'today' && (
                          <Button size="xs" variant="ghost" onClick={() => say(setBookingStatus(b.id, 'no_show'))}>
                            No-show
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="a-card is-flush">
          {waiting.length === 0 ? (
            <Empty art="chiya" title="No one's waiting." body="Walk-ins who join the waitlist show here with their wait so far." />
          ) : (
            <div className="a-list">
              {waiting.map((w, i) => <WaitRow key={w.id} w={w} i={i} s={s} />)}
            </div>
          )}
        </div>
      )}

      <NewBooking open={add} onClose={() => setAdd(false)} />
      <NewWait open={wait} onClose={() => setWait(false)} />
    </div>
  )
}

function WaitRow({ w, i, s }: { w: WaitParty; i: number; s: State }) {
  const options = openTables(s, w.party)
  const [table, setTable] = useState('')
  const pick = table || w.tableId || options[0]?.id || ''
  const label = s.tables.find((t) => t.id === pick)?.label
  return (
    <div className="a-list-row a-wait-row">
      <span className="a-wait-pos" aria-label={`Position ${i + 1}`}>{i + 1}</span>
      <div className="a-cell-main a-grow">
        <strong>{w.name}</strong>
        <span className="a-num">
          {w.party} guests · waiting {mins(w.joinedAt)} of {w.quoted} min quoted{w.phone ? ` · ${w.phone}` : ''}
        </span>
      </div>
      <div className="a-wait-actions">
        {w.status === 'notified' ? <Status c={tone.accent} live>{w.notifiedAt ? `Called ${mins(w.notifiedAt)} ago` : 'Called'}</Status> : <Status c={tone.sky}>Waiting</Status>}
        {options.length > 0 && (
          <select className="a-select" aria-label={`Table for ${w.name}`} value={pick} onChange={(e) => setTable(e.target.value)}>
            {options.map((t) => <option key={t.id} value={t.id}>Table {t.label} · {t.seats}</option>)}
          </select>
        )}
        {w.status === 'waiting' && (
          <Button size="xs" icon={<Bell />} onClick={() => say(notifyWait(w.id, pick || undefined))}>
            {label ? `Call to ${label}` : 'Table ready'}
          </Button>
        )}
        <Button size="xs" variant="primary" onClick={() => say(seatWait(w.id, pick || undefined))}>
          Seat
        </Button>
        {w.status === 'notified' && (
          <Button size="xs" variant="ghost" onClick={() => setWaitStatus(w.id, 'waiting')}>
            Back to waiting
          </Button>
        )}
        <Button size="xs" variant="ghost" onClick={() => { setWaitStatus(w.id, 'left'); toast(`${w.name} left the waitlist.`, { action: 'Undo', onAction: () => setWaitStatus(w.id, 'waiting') }) }}>
          Left
        </Button>
      </div>
    </div>
  )
}

function NewBooking({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState({ name: '', email: '', party: '2', date: '', time: '19:30', tableId: '', note: '' })
  useEffect(() => {
    if (open) setF({ name: '', email: '', party: '2', date: dayKey(new Date()), time: '19:30', tableId: '', note: '' })
  }, [open])
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="New booking"
      sub="The guest gets a confirmation email and a reminder on the day."
      onSubmit={() => {
        const r = addBooking({ name: f.name, email: f.email, party: Number(f.party), at: new Date(`${f.date}T${f.time}`).toISOString(), tableId: f.tableId || undefined, status: 'confirmed', note: f.note || undefined })
        toast(r.ok ? `${f.name}: ${r.msg}` : r.msg, { tone: r.ok ? 'success' : 'danger' })
        if (r.ok) onClose()
      }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">Save booking</Button>
        </>
      }
    >
      <div className="a-form">
        <Field label="Name" htmlFor="b-name">
          <input id="b-name" className="a-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required autoFocus />
        </Field>
        <Field label="Email" htmlFor="b-email">
          <input id="b-email" className="a-input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
        </Field>
        <Field label="Date" htmlFor="b-date">
          <input id="b-date" className="a-input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} required />
        </Field>
        <Field label="Time" htmlFor="b-time">
          <input id="b-time" className="a-input" type="time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} required />
        </Field>
        <Field label="Party size" htmlFor="b-party">
          <input id="b-party" className="a-input" type="number" min={1} max={60} value={f.party} onChange={(e) => setF({ ...f, party: e.target.value })} required />
        </Field>
        <Field label="Table" htmlFor="b-table">
          <select id="b-table" className="a-select" value={f.tableId} onChange={(e) => setF({ ...f, tableId: e.target.value })}>
            <option value="">Decide on the day</option>
            {s.tables.filter((t) => t.seats >= Number(f.party) && (!f.date || freeAt(s, t.id, new Date(`${f.date}T${f.time}`).toISOString()))).map((t) => (
              <option key={t.id} value={t.id}>
                Table {t.label} · {t.seats} seats
              </option>
            ))}
          </select>
        </Field>
        <Field label="Note" htmlFor="b-note" full>
          <input id="b-note" className="a-input" placeholder="Birthday, allergies, seating wishes" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        </Field>
      </div>
    </Dialog>
  )
}

function NewWait({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore()
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [party, setParty] = useState('2')
  const [quoted, setQuoted] = useState('15')
  useEffect(() => {
    if (open) {
      setName('')
      setPhone('')
      setParty('2')
      setQuoted(String(quoteFor(s, 2)))
    }
  }, [open])
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Add to the waitlist"
      onSubmit={() => {
        addWait(name, Number(party), Number(quoted), phone.trim() || undefined)
        toast(`${name} added to the waitlist.`)
        onClose()
      }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">Add party</Button>
        </>
      }
    >
      <div className="a-form">
        <Field label="Name" htmlFor="w-name" full>
          <input id="w-name" className="a-input" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
        </Field>
        <Field label="Party size" htmlFor="w-party">
          <input id="w-party" className="a-input" type="number" min={1} value={party} onChange={(e) => { setParty(e.target.value); setQuoted(String(quoteFor(s, Number(e.target.value) || 1))) }} required />
        </Field>
        <Field label="Phone" htmlFor="w-phone">
          <input id="w-phone" className="a-input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="For a call when the table is ready" />
        </Field>
        <Field label="Quoted wait, minutes" htmlFor="w-quote">
          <input id="w-quote" className="a-input" type="number" min={0} value={quoted} onChange={(e) => setQuoted(e.target.value)} required />
        </Field>
      </div>
    </Dialog>
  )
}
