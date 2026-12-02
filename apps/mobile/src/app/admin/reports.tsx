import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { Download } from 'lucide-react-native'
import { channelLabel, CATS, fmtDate, fmtNum, hourLabel, methodLabel, payTone, useStore, type DaySummary } from '@resto/core'
import { AreaChart, Bars, Button, Card, Empty, HBars, Heatmap, Mix, Row, Screen, Segmented, Stat, T, useTone } from '@/components'
import { useLayout } from '@/lib/hooks'
import { useMoney } from '@/lib/money'
import { shareCsv } from '@/views/admin/csv'
import { Kv } from '@/views/admin/insights/kv'
import { Profit } from '@/views/admin/insights/profit'

const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function sum(days: DaySummary[]) {
  const t = { sales: 0, bills: 0, covers: 0, discounts: 0, voids: 0, byMethod: { cash: 0, card: 0, qr: 0, credit: 0 }, byChannel: { dine_in: 0, takeaway: 0, counter: 0, phone: 0 }, items: {} as Record<string, number> }
  days.forEach((d) => {
    t.sales += d.sales
    t.bills += d.bills
    t.covers += d.covers
    t.discounts += d.discounts
    t.voids += d.voids
    ;(Object.keys(d.byMethod) as (keyof typeof t.byMethod)[]).forEach((k) => (t.byMethod[k] += d.byMethod[k]))
    ;(Object.keys(d.byChannel) as (keyof typeof t.byChannel)[]).forEach((k) => (t.byChannel[k] += d.byChannel[k]))
    Object.entries(d.items).forEach(([k, v]) => (t.items[k] = (t.items[k] ?? 0) + v))
  })
  return t
}

const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : 0)

export default function Reports() {
  const s = useStore()
  const tone = useTone()
  const { cardPadding } = useLayout()
  const { m } = useMoney()
  const [span, setSpan] = useState<'7' | '30' | '45'>('30')
  const [all, setAll] = useState(false)
  const n = Number(span)
  const cur = s.history.slice(-n)
  const prev = s.history.slice(-2 * n, -n)
  const a = useMemo(() => sum(cur), [cur])
  const b = useMemo(() => sum(prev), [prev])
  const from = cur[0]?.date
  const to = cur[cur.length - 1]?.date

  const byCat = s.categories
    .map((cat) => ({ label: cat.name, value: Object.entries(a.items).reduce((t, [id, q]) => { const it = s.menu.find((x) => x.id === id); return it?.categoryId === cat.id ? t + q * it.price : t }, 0) }))
    .filter((x) => x.value > 0)
    .sort((x, y) => y.value - x.value)
  const items = Object.entries(a.items)
    .map(([id, q]) => ({ it: s.menu.find((x) => x.id === id), q }))
    .filter((x) => x.it)
    .map((x) => ({ ...x, sales: x.q * x.it!.price, margin: x.q * (x.it!.price - x.it!.cost) }))
    .sort((x, y) => y.sales - x.sales)
  const foodCost = items.reduce((t, x) => t + x.q * x.it!.cost, 0)

  const weekday = WEEK.map((w, i) => {
    const days = cur.filter((d) => new Date(d.date).getDay() === i)
    return { label: w, value: days.length ? Math.round(days.reduce((t, d) => t + d.sales, 0) / days.length) : 0 }
  })

  const [oh] = s.settings.opensAt.split(':').map(Number)
  const ch = Number(s.settings.closesAt.split(':')[0])
  const openHours = Array.from({ length: Math.max(ch - oh + 1, 1) }, (_, k) => oh + k)
  const heatDays = [1, 2, 3, 4, 5, 6, 0]
  const heat = heatDays.map((dow) => {
    const days = cur.filter((d) => new Date(d.date).getDay() === dow)
    return openHours.map((h) => (days.length ? Math.round(days.reduce((t, d) => t + (d.hours?.[h] ?? 0), 0) / days.length) : 0))
  })

  const fromT = from ? new Date(from).getTime() : 0
  const inSpan = s.payables.filter((p) => new Date(p.issuedAt).getTime() >= fromT)
  const purchases = inSpan.filter((p) => p.category === 'supplier').reduce((t, p) => t + p.amount, 0)
  const expenses = inSpan.filter((p) => p.category !== 'supplier')
  const expTotal = expenses.reduce((t, p) => t + p.amount, 0)
  const byExp = Object.entries(CATS)
    .map(([k, v]) => ({ label: v, value: expenses.filter((p) => p.category === k).reduce((t, p) => t + p.amount, 0) }))
    .filter((x) => x.value)
  const profit = a.sales - purchases - expTotal

  const exportCsv = () =>
    shareCsv(`puzzles-sales-${from}-to-${to}.csv`, [
      ['Date', 'Sales', 'Bills', 'Covers', 'Discounts', 'Voids', 'Cash', 'Card', 'QR', 'Credit', 'Dine-in', 'Takeaway', 'Counter', 'Phone'],
      ...cur.map((d) => [d.date, d.sales / 100, d.bills, d.covers, d.discounts / 100, d.voids, d.byMethod.cash / 100, d.byMethod.card / 100, d.byMethod.qr / 100, d.byMethod.credit / 100, d.byChannel.dine_in / 100, d.byChannel.takeaway / 100, d.byChannel.counter / 100, d.byChannel.phone / 100]),
    ])

  const foot = (t: string) => <T v="caption" c="ink-muted">{t}</T>
  const shown = all ? items : items.slice(0, 10)

  return (
    <Screen
      back="More"
      title="Reports"
      sub={from && to ? `Closed days from ${fmtDate(from)} to ${fmtDate(to)}, compared with the ${n} days before.` : 'No closed days yet.'}
    >
      <Segmented label="Period" value={span} onChange={setSpan} block items={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '45', label: '45 days' }]} />
      <Button label="Export CSV" icon={(p) => <Download {...p} />} onPress={exportCsv} block disabled={!cur.length} />

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Stat label="Sales" value={m(a.sales)} delta={pct(a.sales, b.sales)} foot={foot(`vs previous ${n} days`)} />
        </View>
        <View style={{ flex: 1 }}>
          <Stat label="Bills" value={fmtNum(a.bills)} delta={pct(a.bills, b.bills)} foot={foot(`${fmtNum(Math.round(a.bills / Math.max(n, 1)))} a day`)} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Stat label="Average bill" value={m(Math.round(a.sales / Math.max(a.bills, 1)))} delta={pct(a.sales / Math.max(a.bills, 1), b.sales / Math.max(b.bills, 1))} />
        </View>
        <View style={{ flex: 1 }}>
          <Stat label="Covers" value={fmtNum(a.covers)} delta={pct(a.covers, b.covers)} foot={foot(`${(a.covers / Math.max(a.bills, 1)).toFixed(1)} a bill`)} />
        </View>
      </View>

      <Card title="Daily sales" sub="This period, with the period before as a dashed line">
        {cur.length ? (
          <AreaChart data={cur.map((d) => d.sales)} prev={prev.map((d) => d.sales)} labels={cur.map((d) => fmtDate(d.date))} height={220} format={m} label="Daily sales" curLabel="Sales" prevLabel={`${n} days before`} />
        ) : (
          <Empty art="plate" title="No closed days yet." body="Daily sales appear here after the first day is closed." />
        )}
      </Card>

      <Card title="Average by weekday" sub="Saturday is the busiest day in Nepal">
        <Bars data={weekday} format={m} height={200} label="Average sales by weekday" curLabel="Average" />
      </Card>

      <Card title="Busy hours" sub="Average sales an hour, by weekday, for this period">
        <Heatmap rows={heatDays.map((d) => WEEK[d])} cols={openHours.map(hourLabel)} values={heat} format={m} label="Average sales by weekday and hour" />
      </Card>

      <Card title="Profit picture" sub={`Sales less supplier bills and expenses raised since ${from ? fmtDate(from) : ''}`}>
        <Profit
          lines={[{ label: 'Sales', value: a.sales }, { label: 'Supplier bills', value: purchases }, ...byExp]}
          left={profit}
          leftText={m(profit)}
          m={m}
          foot={`Food cost from recipes for the dishes sold was ${m(foodCost)}, ${a.sales ? Math.round((foodCost / a.sales) * 100) : 0}% of sales.`}
        />
      </Card>

      <Card title="Sales by category">
        <HBars data={byCat.slice(0, 8)} format={m} />
      </Card>

      <Card title="By payment method">
        <Mix data={(['qr', 'cash', 'card', 'credit'] as const).map((k) => ({ label: methodLabel(k), value: a.byMethod[k], color: tone(payTone[k]) }))} format={m} />
      </Card>

      <Card title="By channel">
        <Mix data={(['dine_in', 'takeaway', 'counter', 'phone'] as const).map((k) => ({ label: channelLabel(k), value: a.byChannel[k] }))} format={m} />
      </Card>

      <Card title="Discounts and voids">
        <View style={{ gap: 4 }}>
          <Kv label="Discounts given" value={m(a.discounts)} strong />
          <Kv label="Share of sales" value={`${a.sales ? ((a.discounts / a.sales) * 100).toFixed(1) : 0}%`} />
          <Kv label="Items voided" value={String(a.voids)} strong />
          <Kv label="Previous period" value={`${m(b.discounts)} · ${b.voids} voids`} c="ink-muted" />
        </View>
      </Card>

      <Card title="Dishes" sub="Sorted by sales. Margin uses each dish's food cost." padded={false}>
        <View style={{ paddingHorizontal: cardPadding }}>
          {shown.map((x, i) => (
            <Row
              key={x.it!.id}
              last={i === shown.length - 1}
              title={x.it!.name}
              sub={`${s.categories.find((cat) => cat.id === x.it!.categoryId)?.name ?? ''} · ${fmtNum(x.q)} sold`}
              right={
                <View style={{ alignItems: 'flex-end' }}>
                  <T v="numeric" tabular>{m(x.sales)}</T>
                  <T v="caption" c="ink-muted" tabular>{`${m(x.margin)} margin · ${x.sales ? Math.round((x.margin / x.sales) * 100) : 0}%`}</T>
                </View>
              }
            />
          ))}
        </View>
        {items.length > 10 ? (
          <View style={{ padding: 12 }}>
            <Button variant="ghost" label={all ? 'Show fewer dishes' : `Show all ${items.length} dishes`} onPress={() => setAll(!all)} block />
          </View>
        ) : null}
      </Card>
    </Screen>
  )
}
