import { isToday, tabTotals, type State } from '@resto/core'

export const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

export const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : 0)
export const DAYS = [1, 2, 3, 4, 5, 6, 0]
export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const METHODS = ['qr', 'cash', 'card', 'credit'] as const
export const FLOOR_ORDER = ['bill_requested', 'paid', 'ordered', 'served', 'seated', 'reserved', 'cleaning', 'free']

export function today(s: State) {
  const paid = s.tabs.filter((t) => t.kind === 'bill' && t.status === 'paid' && t.closedAt && isToday(t.closedAt))
  const byMethod = { cash: 0, card: 0, qr: 0, credit: 0 }
  const hours = Array(24).fill(0) as number[]
  const items: Record<string, number> = {}
  let sales = 0
  let covers = 0
  let discounts = 0
  let voids = 0
  paid.forEach((t) => {
    const totals = tabTotals(s, t)
    sales += totals.total
    discounts += totals.discount
    covers += t.channel === 'dine_in' ? t.guests : 1
    hours[new Date(t.closedAt!).getHours()] += totals.total
    t.payments.forEach((p) => (byMethod[p.method] += p.amount))
    t.lines.forEach((l) => {
      if (l.state === 'voided') voids += 1
      else items[l.itemId] = (items[l.itemId] ?? 0) + l.qty
    })
  })
  return { paid, sales, covers, discounts, voids, byMethod, hours, items }
}
