import { useState } from 'react'
import { View } from 'react-native'
import { Bell, Check, Plus, Users } from '@/components/icons'
import { assignTable, daysFrom, fmtDateLong, fmtTime, freeAt, mins, money, notifyWait, seatBooking, seatWait, setBookingStatus, setWaitStatus, tablesFor, useStore, type Booking, type BookingStatus, type State, type WaitParty } from '@resto/core'
import { space } from '@resto/tokens'
import { Button, Card, Empty, Screen, Segmented, Select, Status, T, toast } from '@/components'
import { useTick } from '@/lib/hooks'
import { Actions, Item, Split } from '@/views/admin/money/common'
import { NewBooking, NewWait } from '@/views/admin/money/booking-sheets'

const ST: Record<BookingStatus, [string, string]> = {
  held: ['Awaiting deposit', 'pop-butter'],
  requested: ['Requested', 'pop-butter'],
  confirmed: ['Confirmed', 'pop-sky'],
  arrived: ['Arrived', 'accent'],
  seated: ['Seated', 'success'],
  completed: ['Done', 'ink-faint'],
  cancelled: ['Cancelled', 'ink-faint'],
  no_show: ['No-show', 'danger'],
  expired: ['Hold lapsed', 'ink-faint'],
}
const DIM: BookingStatus[] = ['cancelled', 'no_show', 'expired', 'completed']
const say = (r: { ok: boolean; msg: string }) => toast(r.msg, { tone: r.ok ? 'success' : 'danger' })

const openTables = (s: State, party: number, at?: string) =>
  tablesFor(s, party)
    .filter((t) => !t.tabId && t.state !== 'cleaning' && (!at || freeAt(s, t.id, at)))
    .map((t) => ({ value: t.id, label: `Table ${t.label} · ${t.seats} seats${t.state === 'reserved' ? ' · held' : ''}` }))

function deposit(s: State, b: Booking) {
  const d = b.deposit
  if (!d) return ''
  const net = d.paid - d.refunded
  if (d.refunded) return ` · ${money(s, d.refunded)} refunded`
  if (d.kept && net) return ` · ${money(s, net)} deposit kept`
  return net ? ` · ${money(s, net)} paid` : ` · ${money(s, d.amount)} due`
}

export default function Bookings() {
  useTick()
  const s = useStore()
  const [view, setView] = useState<'today' | 'upcoming' | 'waitlist'>('today')
  const [add, setAdd] = useState(false)
  const [wait, setWait] = useState(false)
  const today = s.bookings.filter((b) => daysFrom(b.at) === 0 && b.status !== 'expired').sort((a, b) => a.at.localeCompare(b.at))
  const upcoming = s.bookings.filter((b) => daysFrom(b.at) > 0 && b.status !== 'expired').sort((a, b) => a.at.localeCompare(b.at))
  const waiting = s.waitlist.filter((w) => w.status === 'waiting' || w.status === 'notified')
  const list = view === 'today' ? today : upcoming
  const covers = today.filter((b) => !DIM.includes(b.status)).reduce((a, b) => a + b.party, 0)
  const tableLabel = (id?: string) => s.tables.find((t) => t.id === id)?.label

  return (
    <Screen back="More" title="Bookings" sub={`${today.length} today · ${covers} ${covers === 1 ? 'guest' : 'guests'} · ${waiting.length} waiting`}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
        <Button variant="primary" icon={(p) => <Plus {...p} />} label="New booking" onPress={() => setAdd(true)} />
        <Button icon={(p) => <Users {...p} />} label="Add walk-in to waitlist" onPress={() => setWait(true)} />
      </View>
      <Segmented label="Bookings" value={view} onChange={setView} block items={[{ value: 'today', label: 'Today', count: today.length }, { value: 'upcoming', label: 'Upcoming', count: upcoming.length }, { value: 'waitlist', label: 'Waitlist', count: waiting.length }]} />

      {view !== 'waitlist' ? (
        <Card>
          {list.length === 0 ? (
            <Empty art="bell" title={view === 'today' ? 'No bookings today.' : 'Nothing booked ahead.'} body="Guests book from the Puzzles app. You can also add phone bookings here." />
          ) : (
            list.map((b, i) => (
              <Item key={b.id} last={i === list.length - 1} dim={DIM.includes(b.status)}>
                <Split
                  left={
                    <>
                      <T v="bodySM">{b.name}</T>
                      <T v="caption" c="ink-muted">{b.note ?? b.email}</T>
                    </>
                  }
                  right={<Status token={ST[b.status][1]}>{ST[b.status][0]}</Status>}
                />
                <T v="bodyS" c="ink-muted" tabular>
                  {view === 'today' ? fmtTime(b.at) : `${fmtDateLong(b.at)} · ${fmtTime(b.at)}`} · {b.party} guests · {b.tableId ? `Table ${tableLabel(b.tableId)}` : 'No table yet'}{deposit(s, b)}
                  {b.preorder?.length ? ` · ${b.preorder.reduce((a, p) => a + p.qty, 0)} pre-ordered` : ''}
                </T>
                {['requested', 'confirmed', 'arrived'].includes(b.status) && (
                  <Select label={`Table for ${b.name}`} value={b.tableId ?? ''} placeholder="Pick a table" options={openTables(s, b.party, view === 'today' ? undefined : b.at).concat(b.tableId && !openTables(s, b.party).some((o) => o.value === b.tableId) ? [{ value: b.tableId, label: `Table ${tableLabel(b.tableId)}` }] : [])} onChange={(t) => say(assignTable(b.id, t))} />
                )}
                <Actions>
                  {b.status === 'requested' && <Button size="sm" icon={(p) => <Check {...p} />} label="Confirm" onPress={() => say(setBookingStatus(b.id, 'confirmed'))} />}
                  {b.status === 'confirmed' && view === 'today' && <Button size="sm" label="Arrived" onPress={() => say(setBookingStatus(b.id, 'arrived'))} />}
                  {['confirmed', 'arrived', 'requested'].includes(b.status) && view === 'today' && <Button size="sm" variant="primary" label="Seat party" onPress={() => say(seatBooking(b.id))} />}
                  {['held', 'requested', 'confirmed', 'arrived'].includes(b.status) && (
                    <Button size="sm" variant="ghost" label="Cancel" accessibilityLabel={`Cancel booking for ${b.name}`} onPress={() => say(setBookingStatus(b.id, 'cancelled'))} />
                  )}
                  {b.status === 'confirmed' && view === 'today' && (
                    <Button size="sm" variant="ghost" label="No-show" accessibilityLabel={`Mark ${b.name} as a no-show`} onPress={() => say(setBookingStatus(b.id, 'no_show'))} />
                  )}
                </Actions>
              </Item>
            ))
          )}
        </Card>
      ) : (
        <Card>
          {waiting.length === 0 ? (
            <Empty art="chiya" title="No one's waiting." body="Walk-ins with no free table join here. Their wait is worked out from the tables in use." />
          ) : (
            waiting.map((w, i) => <WaitRow key={w.id} w={w} i={i} last={i === waiting.length - 1} s={s} />)
          )}
        </Card>
      )}

      <NewBooking open={add} onClose={() => setAdd(false)} />
      <NewWait open={wait} onClose={() => setWait(false)} />
    </Screen>
  )
}

function WaitRow({ w, i, last, s }: { w: WaitParty; i: number; last: boolean; s: State }) {
  const [table, setTable] = useState(w.tableId ?? '')
  const options = openTables(s, w.party)
  const pick = table || w.tableId || options[0]?.value || ''
  const label = s.tables.find((t) => t.id === pick)?.label
  return (
    <Item last={last}>
      <Split
        left={
          <>
            <T v="bodySM">{i + 1}. {w.name}</T>
            <T v="caption" c="ink-muted" tabular>
              {w.party} guests · waiting {mins(w.joinedAt)} of {w.quoted} min quoted{w.phone ? ` · ${w.phone}` : ''}
            </T>
          </>
        }
        right={w.status === 'notified' ? <Status token="accent" live>{w.notifiedAt ? `Called ${mins(w.notifiedAt)} ago` : 'Called'}</Status> : <Status token="pop-sky">Waiting</Status>}
      />
      {options.length > 0 && <Select label={`Table for ${w.name}`} value={pick} options={options} onChange={setTable} />}
      <Actions>
        {w.status === 'waiting' && <Button size="sm" icon={(p) => <Bell {...p} />} label={label ? `Call to ${label}` : 'Table ready'} accessibilityLabel={`Tell ${w.name} their table is ready`} onPress={() => say(notifyWait(w.id, pick || undefined))} />}
        <Button size="sm" variant="primary" label="Seat" accessibilityLabel={`Seat ${w.name}`} onPress={() => say(seatWait(w.id, pick || undefined))} />
        {w.status === 'notified' && <Button size="sm" variant="ghost" label="Back to waiting" onPress={() => setWaitStatus(w.id, 'waiting')} />}
        <Button size="sm" variant="ghost" label="Left" accessibilityLabel={`Mark ${w.name} as left`} onPress={() => { setWaitStatus(w.id, 'left'); toast(`${w.name} left the waitlist.`, { action: 'Undo', onAction: () => setWaitStatus(w.id, 'waiting') }) }} />
      </Actions>
    </Item>
  )
}
