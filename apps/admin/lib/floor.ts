import { openTable, seatHeldParty, type DiningTable, type State } from '@resto/core'
import { toast } from '@/components/ui'

export function walkIn(tableId: string, guests: number) {
  const r = openTable(tableId, guests)
  if (r.ok) toast(r.msg)
  else if (r.conflict)
    toast(r.msg, {
      tone: 'danger',
      action: 'Seat anyway',
      onAction: () => {
        const f = openTable(tableId, guests, true)
        toast(f.msg, { tone: f.ok ? 'success' : 'danger' })
      },
    })
  else toast(r.msg, { tone: 'danger' })
}

export function seatHeld(s: State, t: DiningTable) {
  const r = seatHeldParty(s, t)
  toast(r.msg, { tone: r.ok ? 'success' : 'danger' })
}
