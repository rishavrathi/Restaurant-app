import { openTable, seatHeldParty, type DiningTable, type State } from '@resto/core'
import { toast } from '@/components'

export { heldFor } from '@resto/core'

export function walkIn(tableId: string, guests: number, done?: () => void) {
  const r = openTable(tableId, guests)
  if (r.ok) {
    toast(r.msg, { tone: 'success' })
    done?.()
  } else if (r.conflict)
    toast(r.msg, {
      tone: 'danger',
      action: 'Seat anyway',
      onAction: () => {
        const f = openTable(tableId, guests, true)
        toast(f.msg, { tone: f.ok ? 'success' : 'danger' })
        if (f.ok) done?.()
      },
    })
  else toast(r.msg, { tone: 'danger' })
}

export function seatHeld(s: State, t: DiningTable, done?: () => void) {
  const r = seatHeldParty(s, t)
  toast(r.msg, { tone: r.ok ? 'success' : 'danger' })
  if (r.ok) done?.()
}
