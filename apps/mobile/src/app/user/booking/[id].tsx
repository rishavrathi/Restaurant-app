import { useState } from 'react'
import { Linking, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { CalendarPlus, Check, MapPin, Phone, UtensilsCrossed } from '@/components/icons'
import { cancelBooking, changeBooking, fmtDateLong, fmtTime, intentFor, money, refundDue, SEATING, slotsFor, type Booking, type State } from '@resto/core'
import { radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Banner, Button, ConfirmSheet, Empty, Field, Row, Screen, Select, Sheet, Status, Stepper, T, toast } from '@/components'
import { useUser } from '@/lib/session'
import { useNow } from '@/lib/hooks'
import { PaySheet } from '@/views/user/pay'
import { BOOKING_STATUS, PreorderSheet } from '@/views/user/preorder'

const H = 3_600_000
const STEPS = ['Booked', 'Confirmed', 'Arrived', 'Seated'] as const

function stepOf(b: Booking) {
  if (b.status === 'seated' || b.status === 'completed') return 3
  if (b.status === 'arrived') return 2
  if (b.status === 'confirmed') return 1
  return 0
}

const gcal = (s: State, b: Booking) => {
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const start = new Date(b.at)
  const end = new Date(start.getTime() + s.settings.bookingMinutes * 60_000)
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`Table at ${s.settings.restaurant}`)}&dates=${f(start)}/${f(end)}&details=${encodeURIComponent(`${b.party} guests. Booking ${b.id.slice(-6).toUpperCase()}.`)}&location=${encodeURIComponent(s.settings.address)}`
}

export default function BookingDetail() {
  const { id, pay: payParam } = useLocalSearchParams<{ id: string; pay?: string }>()
  const { s, user } = useUser()
  const { c } = useTheme()
  const now = useNow(1000)
  const [pay, setPay] = useState(payParam === '1')
  const [cancel, setCancel] = useState(false)
  const [pre, setPre] = useState(false)
  const [change, setChange] = useState(false)
  const b = s.bookings.find((x) => x.id === id && x.userId === user?.id)
  if (!user || !b) return <Screen back title="Booking"><Empty art="bell" title="This booking is not on your account" body="It may have been removed. Your other bookings are on the Visit tab." /></Screen>

  const table = s.tables.find((t) => t.id === b.tableId)
  const area = s.areas.find((a) => a.id === table?.areaId)?.name
  const dep = b.deposit
  const paid = (dep?.paid ?? 0) - (dep?.refunded ?? 0)
  const due = dep ? Math.max(dep.amount - dep.paid, 0) : 0
  const intent = intentFor(s, dep?.intentId)
  const left = b.holdUntil ? Math.max(0, new Date(b.holdUntil).getTime() - now) : 0
  const freeUntil = new Date(new Date(b.at).getTime() - s.settings.freeCancelHours * H)
  const live = ['held', 'requested', 'confirmed', 'arrived'].includes(b.status)
  const back = refundDue(s, b)
  const step = stepOf(b)
  const items = (b.preorder ?? []).reduce((a, l) => a + l.qty, 0)
  const directions = () => Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent(`${s.settings.restaurant}, ${s.settings.address}`)}`).catch(() => toast('No maps app could open the address.', { tone: 'danger' }))
  const call = () => Linking.openURL(`tel:${s.settings.phone.replace(/[^\d+]/g, '')}`).catch(() => toast(`The number is ${s.settings.phone}.`, { tone: 'danger' }))

  return (
    <Screen
      back
      title={fmtDateLong(b.at)}
      sub={`${fmtTime(b.at)} · ${b.party} ${b.party === 1 ? 'guest' : 'guests'}`}
      footer={b.status === 'held' && due > 0 && left > 0 ? <Button block variant="primary" label={`Pay ${money(s, due)} deposit`} onPress={() => setPay(true)} /> : undefined}
    >
      <View style={{ flexDirection: 'row' }}>
        <Status token={BOOKING_STATUS[b.status][1]}>{BOOKING_STATUS[b.status][0]}</Status>
      </View>

      {b.status === 'held' && (left > 0 ? (
        <Banner tone="accent" title={`Table held for ${Math.floor(left / 60_000)}:${String(Math.floor((left % 60_000) / 1000)).padStart(2, '0')}`} body={`Pay the ${money(s, due)} deposit to confirm. It comes off your bill on the night.`} />
      ) : (
        <Banner tone="danger" title="The hold ran out" body="The table went back on the list. Book again to pick a time." action={<Button size="sm" label="Book again" onPress={() => router.replace('/user/book')} />} />
      ))}
      {b.status === 'expired' && <Banner tone="danger" title="The hold ran out" body="No deposit came through, so the table went back on the list." action={<Button size="sm" label="Book again" onPress={() => router.replace('/user/book')} />} />}
      {b.status === 'cancelled' && <Banner body={`${b.cancelReason ?? 'Cancelled'}.${dep?.refunded ? ` ${money(s, dep.refunded)} refunded to the card or UPI you paid with.` : dep?.kept ? ` The ${money(s, paid)} deposit was kept.` : ''}`} />}
      {b.status === 'no_show' && <Banner tone="danger" body={`We held the table ${s.settings.noShowGraceMin} minutes past ${fmtTime(b.at)}.${dep?.kept ? ` The ${money(s, paid)} deposit was kept.` : ''}`} />}
      {b.status === 'seated' && <Banner tone="accent" title={`You're at table ${table?.label ?? ''}`} body="Order from the Menu tab. It goes straight to the kitchen and onto this table's bill." action={<Button size="sm" label="Open menu" onPress={() => router.navigate('/user/menu')} />} />}

      {!['cancelled', 'no_show', 'expired', 'held'].includes(b.status) && (
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {STEPS.map((label, i) => (
            <View key={label} style={{ flex: 1, gap: 8 }}>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: i <= step ? c.success : c.line }} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                {i <= step ? <Check size={12} color={c.success} strokeWidth={3} /> : null}
                <T v="caption" c={i <= step ? 'ink' : 'ink-faint'}>{label}</T>
              </View>
            </View>
          ))}
        </View>
      )}

      <View style={{ borderRadius: radius.lg, backgroundColor: c.surface, paddingHorizontal: 16 }}>
        <Row title="Table" meta={table ? `${table.label}${area ? `, ${area}` : ''}` : 'Picked on the day'} />
        <Row title="Seating" meta={SEATING[b.seating ?? 'any']} />
        {b.occasion ? <Row title="Occasion" meta={b.occasion} /> : null}
        {b.note ? <Row title="Note" meta={b.note} /> : null}
        <Row title="Reference" meta={b.id.slice(-6).toUpperCase()} />
      </View>

      {dep && (
        <View style={{ borderRadius: radius.lg, backgroundColor: c.surface, padding: 16, gap: 8 }}>
          <T v="cardTitle">Deposit</T>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="bodyS" c="ink-muted">{dep.paid ? `Paid${intent?.method === 'card' ? ` by ${intent.card?.brand} ${intent.card?.last4}` : intent ? ' by UPI' : ''}` : 'Due'}</T>
            <T v="bodySM" tabular>{money(s, dep.paid || dep.amount)}</T>
          </View>
          {dep.refunded ? (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T v="bodyS" c="ink-muted">Refunded</T>
              <T v="bodySM" c="success" tabular>{money(s, dep.refunded)}</T>
            </View>
          ) : null}
          {live && <T v="caption" c="ink-muted">{now < freeUntil.getTime() ? `Free to cancel until ${fmtDateLong(freeUntil)}, ${fmtTime(freeUntil.toISOString())}. After that the deposit is kept.` : 'Inside the free-cancel window, so the deposit is kept if you cancel.'}</T>}
        </View>
      )}

      {live && (
        <Row title={items ? `Pre-order, ${items} ${items === 1 ? 'dish' : 'dishes'}` : 'Pre-order food'} sub="The kitchen starts it when you sit down." left={<UtensilsCrossed size={20} color={c.ink} />} onPress={() => setPre(true)} />
      )}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button size="sm" icon={(p) => <MapPin {...p} />} label="Directions" onPress={directions} />
        <Button size="sm" icon={(p) => <Phone {...p} />} label="Call" onPress={call} />
        {live && <Button size="sm" icon={(p) => <CalendarPlus {...p} />} label="Add to calendar" onPress={() => Linking.openURL(gcal(s, b)).catch(() => {})} />}
      </View>

      {live && b.status !== 'arrived' && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {b.status !== 'held' && !b.specialId && <Button label="Change time or party" onPress={() => setChange(true)} style={{ flex: 1 }} />}
          <Button variant="ghost" label="Cancel booking" onPress={() => setCancel(true)} style={{ flex: 1 }} />
        </View>
      )}

      <PaySheet open={pay} onClose={() => setPay(false)} purpose="deposit" refId={b.id} title="Booking deposit" onPaid={() => setTimeout(() => setPay(false), 1600)} />
      <PreorderSheet booking={pre ? b : undefined} onClose={() => setPre(false)} />
      <ChangeSheet open={change} b={b} onClose={() => setChange(false)} />
      <ConfirmSheet
        open={cancel}
        onClose={() => setCancel(false)}
        title="Cancel this booking?"
        body={`${fmtDateLong(b.at)} at ${fmtTime(b.at)} for ${b.party}.${paid > 0 ? (back ? ` Your ${money(s, back)} deposit comes back in full.` : ` The ${money(s, paid)} deposit is kept, as it is under ${s.settings.freeCancelHours} hours to go.`) : ''}`}
        confirm="Cancel booking"
        keepLabel="Keep it"
        danger
        note="The table goes back on the list right away."
        onConfirm={() => {
          const r = cancelBooking(b.id)
          setCancel(false)
          toast(r.msg, { tone: r.ok ? 'success' : 'danger' })
        }}
      />
    </Screen>
  )
}

function ChangeSheet({ open, b, onClose }: { open: boolean; b: Booking; onClose: () => void }) {
  const { s } = useUser()
  const [party, setParty] = useState(b.party)
  const [day, setDay] = useState(() => new Date(b.at).toDateString())
  const [at, setAt] = useState(b.at)
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    d.setDate(d.getDate() + i)
    return d
  })
  const pick = days.find((d) => d.toDateString() === day) ?? days[0]!
  const others = { ...s, bookings: s.bookings.filter((x) => x.id !== b.id) }
  const times = slotsFor(others, pick, party, b.seating ?? 'any').filter((x) => x.free)
  const value = times.some((t) => t.at === at) ? at : times[0]?.at
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Change booking"
      footer={
        <Button
          block
          variant="primary"
          label="Save changes"
          disabled={!value}
          onPress={() => {
            const r = changeBooking(b.id, { at: value, party })
            toast(r.msg, { tone: r.ok ? 'success' : 'danger' })
            if (r.ok) onClose()
          }}
        />
      }
    >
      <Field label="Guests">
        <Stepper label="Guests" value={party} min={1} max={30} onChange={setParty} />
      </Field>
      <Field label="Day">
        <Select label="Day" value={day} options={days.map((d, i) => ({ value: d.toDateString(), label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : fmtDateLong(d) }))} onChange={setDay} />
      </Field>
      <Field label="Time" help={times.length ? undefined : `Nothing free for ${party} that day.`}>
        {times.length ? <Select label="Time" value={value} options={times.map((t) => ({ value: t.at, label: fmtTime(t.at) }))} onChange={setAt} /> : <T v="bodyS" c="ink-muted">Pick another day.</T>}
      </Field>
    </Sheet>
  )
}
