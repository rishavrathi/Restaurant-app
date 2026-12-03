import { useState } from 'react'
import { View } from 'react-native'
import { dietOk, setPreorder, type Booking } from '@resto/core'
import { Field, Row, SearchInput, Sheet, SlideAction, Stepper, T, toast } from '@/components'
import { useUser } from '@/lib/session'

export const BOOKING_STATUS: Record<Booking['status'], [string, string]> = {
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

export function PreorderSheet({ booking, onClose }: { booking?: Booking; onClose: () => void }) {
  const { s, user } = useUser()
  const [q, setQ] = useState('')
  const [qty, setQty] = useState<Record<string, number>>({})
  const [last, setLast] = useState<string>()
  if (booking && booking.id !== last) {
    setLast(booking.id)
    setQty(Object.fromEntries((booking.preorder ?? []).map((l) => [l.itemId, l.qty])))
  }
  const items = s.menu.filter((m) => m.available && (!user || dietOk(m, user.diet)) && (!q || m.name.toLowerCase().includes(q.toLowerCase())))
  return (
    <Sheet
      open={!!booking}
      onClose={onClose}
      title="Pre-order food"
      sub="The kitchen starts it shortly before you arrive. Pay at the table as usual."
      footer={
        <SlideAction
          key={booking?.id}
          height={64}
          label="Slide to save the pre-order"
          doneLabel="Pre-order saved"
          onCommit={() => {
            setPreorder(booking!.id, Object.entries(qty).filter(([, n]) => n > 0).map(([itemId, n]) => ({ itemId, qty: n })))
            toast('Pre-order saved.')
            setTimeout(onClose, 600)
          }}
        />
      }
    >
      <SearchInput value={q} onChange={setQ} placeholder="Search dishes" />
      <View>
        {items.map((m) => (
          <Row key={m.id} title={m.name} right={<Stepper label={m.name} value={qty[m.id] ?? 0} min={0} max={20} onChange={(n) => setQty((x) => ({ ...x, [m.id]: n }))} />} />
        ))}
      </View>
      {!items.length ? <Field label="No dishes match"><T v="bodyS" c="ink-muted">Clear the search to see more.</T></Field> : null}
    </Sheet>
  )
}
