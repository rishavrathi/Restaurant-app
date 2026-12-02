'use client'

import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { useStore, money, channelLabel, methodLabel } from '@resto/core'
import { downloadCsv } from '@/lib/csv'
import { fmtDate, fmtNum, hourLabel } from '@resto/core'
import { PageHead, Card, Button, Stat, Tabs } from '@/components/ui'
import { AreaChart, Bars, HBars, Mix, Heatmap } from '@/components/charts'
import { CATS } from '@/components/bits'
import type { DaySummary } from '@resto/core'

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
  const [span, setSpan] = useState<'7' | '30' | '45'>('30')
  const n = Number(span)
  const cur = s.history.slice(-n)
  const prev = s.history.slice(-2 * n, -n)
  const a = useMemo(() => sum(cur), [cur])
  const b = useMemo(() => sum(prev), [prev])
  const m = (x: number) => money(s, x)
  const from = cur[0]?.date
  const to = cur[cur.length - 1]?.date

  const byCat = s.categories
    .map((c) => ({ label: c.name, value: Object.entries(a.items).reduce((t, [id, q]) => { const it = s.menu.find((x) => x.id === id); return it?.categoryId === c.id ? t + q * it.price : t }, 0) }))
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
  const openHours = Array.from({ length: ch - oh + 1 }, (_, k) => oh + k)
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
    downloadCsv(`puzzles-sales-${from}-to-${to}.csv`, [
      ['Date', 'Sales', 'Bills', 'Covers', 'Discounts', 'Voids', 'Cash', 'Card', 'QR', 'Credit', 'Dine-in', 'Takeaway', 'Counter', 'Phone'],
      ...cur.map((d) => [d.date, d.sales / 100, d.bills, d.covers, d.discounts / 100, d.voids, d.byMethod.cash / 100, d.byMethod.card / 100, d.byMethod.qr / 100, d.byMethod.credit / 100, d.byChannel.dine_in / 100, d.byChannel.takeaway / 100, d.byChannel.counter / 100, d.byChannel.phone / 100]),
    ])

  return (
    <div className="a-page">
      <PageHead
        title="Reports"
        sub={from && to ? `Closed days from ${fmtDate(from)} to ${fmtDate(to)}, compared with the ${n} days before.` : 'No closed days yet.'}
        actions={
          <>
            <Tabs label="Period" value={span} onChange={setSpan} items={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '45', label: '45 days' }]} />
            <Button icon={<Download />} onClick={exportCsv}>
              Export CSV
            </Button>
          </>
        }
      />
      <div className="a-grid">
        <div className="a-span-3">
          <Stat label="Sales" value={m(a.sales)} delta={pct(a.sales, b.sales)} foot={<span>vs previous {n} days</span>} />
        </div>
        <div className="a-span-3">
          <Stat label="Bills" value={fmtNum(a.bills)} delta={pct(a.bills, b.bills)} foot={<span>{fmtNum(Math.round(a.bills / Math.max(n, 1)))} a day</span>} />
        </div>
        <div className="a-span-3">
          <Stat label="Average bill" value={m(Math.round(a.sales / Math.max(a.bills, 1)))} delta={pct(a.sales / Math.max(a.bills, 1), b.sales / Math.max(b.bills, 1))} />
        </div>
        <div className="a-span-3">
          <Stat label="Covers" value={fmtNum(a.covers)} delta={pct(a.covers, b.covers)} foot={<span>{(a.covers / Math.max(a.bills, 1)).toFixed(1)} a bill</span>} />
        </div>

        <div className="a-span-8">
          <Card title="Daily sales" sub="This period, with the period before as a dashed line">
            <AreaChart data={cur.map((d) => d.sales)} prev={prev.map((d) => d.sales)} labels={cur.map((d) => fmtDate(d.date))} height={264} format={m} label="Daily sales" curLabel="Sales" prevLabel={`${n} days before`} />
          </Card>
        </div>
        <div className="a-span-4">
          <Card title="Average by weekday" sub="Saturday is the busiest day in Nepal">
            <Bars data={weekday} format={m} height={264} label="Average sales by weekday" curLabel="Average" />
          </Card>
        </div>

        <div className="a-span-12">
          <Card title="Busy hours" sub="Average sales an hour, by weekday, for this period">
            <Heatmap rows={heatDays.map((d) => WEEK[d])} cols={openHours.map(hourLabel)} values={heat} format={m} label="Average sales by weekday and hour" />
          </Card>
        </div>

        <div className="a-span-5">
          <Card title="Profit picture" sub={`Sales less supplier bills and expenses raised since ${from ? fmtDate(from) : ''}`}>
            <div className="a-totals" style={{ paddingTop: 0, boxShadow: 'none' }}>
              <div>
                <span>Sales</span>
                <span>{m(a.sales)}</span>
              </div>
              <div>
                <span>Supplier bills</span>
                <span>−{m(purchases)}</span>
              </div>
              {byExp.map((e) => (
                <div key={e.label}>
                  <span>{e.label}</span>
                  <span>−{m(e.value)}</span>
                </div>
              ))}
              <div className="is-total">
                <span>What&apos;s left</span>
                <span className={profit < 0 ? 'a-danger' : 'a-success'}>{m(profit)}</span>
              </div>
            </div>
            <p className="a-help">Food cost from recipes for the dishes sold was {m(foodCost)}, {a.sales ? Math.round((foodCost / a.sales) * 100) : 0}% of sales.</p>
          </Card>
        </div>
        <div className="a-span-7">
          <Card title="Sales by category">
            <HBars data={byCat.slice(0, 8)} format={m} />
          </Card>
        </div>

        <div className="a-span-4">
          <Card title="By payment method">
            <Mix data={(['qr', 'cash', 'card', 'credit'] as const).map((k) => ({ label: methodLabel(k), value: a.byMethod[k] }))} format={m} />
          </Card>
        </div>
        <div className="a-span-4">
          <Card title="By channel">
            <Mix data={(['dine_in', 'takeaway', 'counter', 'phone'] as const).map((k) => ({ label: channelLabel(k), value: a.byChannel[k] }))} format={m} />
          </Card>
        </div>
        <div className="a-span-4">
          <Card title="Discounts and voids">
            <dl className="a-kv">
              <dt>Discounts given</dt>
              <dd className="a-strong">{m(a.discounts)}</dd>
              <dt>Share of sales</dt>
              <dd>{a.sales ? ((a.discounts / a.sales) * 100).toFixed(1) : 0}%</dd>
              <dt>Items voided</dt>
              <dd className="a-strong">{a.voids}</dd>
              <dt>Previous period</dt>
              <dd className="a-muted">
                {m(b.discounts)} · {b.voids} voids
              </dd>
            </dl>
          </Card>
        </div>

        <div className="a-span-12">
          <Card title="Dishes" sub="Sorted by sales. Margin uses each dish's food cost." flush>
            <div className="a-table-wrap" style={{ maxHeight: 560 }}>
              <table className="a-table">
                <thead>
                  <tr>
                    <th>Dish</th>
                    <th>Category</th>
                    <th className="is-num">Sold</th>
                    <th className="is-num">Sales</th>
                    <th className="is-num">Margin</th>
                    <th className="is-num">Margin %</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((x) => (
                    <tr key={x.it!.id}>
                      <td className="a-strong">{x.it!.name}</td>
                      <td className="a-muted">{s.categories.find((c) => c.id === x.it!.categoryId)?.name}</td>
                      <td className="is-num">{fmtNum(x.q)}</td>
                      <td className="is-num a-strong">{m(x.sales)}</td>
                      <td className="is-num">{m(x.margin)}</td>
                      <td className="is-num a-muted">{x.sales ? Math.round((x.margin / x.sales) * 100) : 0}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
