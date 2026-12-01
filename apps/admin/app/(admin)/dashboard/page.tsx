'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Receipt, Users, Banknote, Wallet, ShieldCheck, Plus, ChartColumn, BellRing, Droplets, HandPlatter, Clock } from 'lucide-react'
import { useStore, money, tabTotals, isToday, me, isOwner, lowStock, paidOf, dueStatus, expectedCash, methodLabel } from '@/lib/store'
import { fmtDate, fmtDateLong, fmtTime, fmtWeekday, mins, dueText, since, daysFrom, hourLabel } from '@/lib/format'
import { Card, Delta, Stat, Status, Empty } from '@/components/ui'
import { stateWord, stateColor, ActionTag } from '@/components/bits'
import { AreaChart, Bars, HBars, Heatmap, Gauge, TickBar, Mix, MIX } from '@/components/charts'
import type { State } from '@/lib/types'

function useCountUp(to: number, ms = 1400) {
  const [v, setV] = useState(0)
  const from = useRef(0)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setV(to)
    const start = performance.now()
    const a = from.current
    let raf = 0
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms)
      setV(Math.round(a + (to - a) * (1 - Math.pow(1 - k, 4))))
      if (k < 1) raf = requestAnimationFrame(tick)
      else from.current = to
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, ms])
  return v
}

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : 0)
const DAYS = [1, 2, 3, 4, 5, 6, 0]
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const METHODS = ['qr', 'cash', 'card', 'credit'] as const
const FLOOR_ORDER = ['bill_requested', 'paid', 'ordered', 'served', 'seated', 'reserved', 'cleaning', 'free']

function today(s: State) {
  const paid = s.tabs.filter((t) => t.kind === 'bill' && t.status === 'paid' && t.closedAt && isToday(t.closedAt))
  const byMethod = { cash: 0, card: 0, qr: 0, credit: 0 }
  const hours = Array(24).fill(0) as number[]
  const items: Record<string, number> = {}
  let sales = 0
  let covers = 0
  paid.forEach((t) => {
    const total = tabTotals(s, t).total
    sales += total
    covers += t.channel === 'dine_in' ? t.guests : 1
    hours[new Date(t.closedAt!).getHours()] += total
    t.payments.forEach((p) => (byMethod[p.method] += p.amount))
    t.lines.filter((l) => l.state !== 'voided').forEach((l) => (items[l.itemId] = (items[l.itemId] ?? 0) + l.qty))
  })
  return { paid, sales, covers, byMethod, hours, items }
}

export default function Dashboard() {
  const s = useStore()
  const person = me(s)!
  const owner = isOwner(s)
  const t = today(s)
  const m = (n: number) => money(s, n)
  const animated = useCountUp(t.sales)

  const lastWeek = s.history[s.history.length - 7]
  const lastDay = lastWeek ? fmtWeekday(lastWeek.date) : 'week'
  const [oh, om] = s.settings.opensAt.split(':').map(Number)
  const ch = Number(s.settings.closesAt.split(':')[0])
  const openHours = Array.from({ length: ch - oh + 1 }, (_, k) => oh + k)
  const open = new Date()
  open.setHours(oh, om, 0, 0)
  const fraction = Math.min(1, Math.max(0.05, (Date.now() - open.getTime()) / ((ch - oh + 0.5) * 3_600_000)))
  const pace = (v: number) => v * (Date.now() < open.getTime() ? 1 : fraction)
  const avgBill = t.paid.length ? Math.round(t.sales / t.paid.length) : 0
  const lastAvg = lastWeek ? Math.round(lastWeek.sales / Math.max(lastWeek.bills, 1)) : 0

  const last30 = s.history.slice(-29)
  const prev30 = s.history.slice(-59, -29)
  const chart = [...last30.map((d) => d.sales), t.sales]
  const prevChart = [...prev30.map((d) => d.sales), prev30[prev30.length - 1]?.sales ?? 0]
  const labels = [...last30.map((d) => fmtDate(d.date)), 'Today']
  const sum30 = chart.reduce((a, b) => a + b, 0)
  const sumPrev = prevChart.reduce((a, b) => a + b, 0)

  const weeks = s.history.slice(-28)
  const heat = DAYS.map((dow) => {
    const days = weeks.filter((d) => new Date(d.date).getDay() === dow)
    return openHours.map((h) => (days.length ? Math.round(days.reduce((a, d) => a + (d.hours?.[h] ?? 0), 0) / days.length) : 0))
  })
  let peak = { r: 0, c: 0 }
  heat.forEach((row, r) => row.forEach((v, c) => v > heat[peak.r][peak.c] && (peak = { r, c })))
  const openTotal = heat.flat()
  const avgHour = openTotal.length ? Math.round(openTotal.reduce((a, b) => a + b, 0) / openTotal.length) : 0
  const nowH = new Date().getHours()

  const live = s.tables.filter((x) => ['seated', 'ordered', 'served', 'bill_requested'].includes(x.state))
  const guestsIn = live.reduce((a, x) => a + (x.guests ?? 0), 0)
  const floor = [...s.tables].sort((a, b) => FLOOR_ORDER.indexOf(a.state) - FLOOR_ORDER.indexOf(b.state))
  const floorCounts = FLOOR_ORDER.map((st) => ({ st, n: s.tables.filter((x) => x.state === st).length })).filter((x) => x.n)
  const pending = s.approvals.filter((a) => a.status === 'pending')
  const attention = s.tables
    .filter((x) => x.request || x.state === 'bill_requested' || (x.seatedAt && ['seated', 'ordered', 'served'].includes(x.state) && Date.now() - new Date(x.seatedAt).getTime() > 75 * 60_000))
    .sort((a, b) => (b.request ? 1 : 0) - (a.request ? 1 : 0))

  const shift = s.shifts.find((x) => !x.closedAt)
  const dueSoon = s.payables
    .map((p) => ({ p, paid: paidOf(p), st: dueStatus(p.amount, paidOf(p), p.dueAt) }))
    .filter((x) => x.st !== 'paid' && daysFrom(x.p.dueAt) <= 7)
    .sort((a, b) => a.p.dueAt.localeCompare(b.p.dueAt))
  const dueTotal = dueSoon.reduce((a, x) => a + x.p.amount - x.paid, 0)
  const overdue = dueSoon.filter((x) => x.st === 'overdue').reduce((a, x) => a + x.p.amount - x.paid, 0)

  const recv = s.receivables.map((r) => ({ r, left: r.amount - paidOf(r), age: -daysFrom(r.issuedAt) })).filter((x) => x.left > 0)
  const buckets = [
    { label: 'Under 30 days', value: recv.filter((x) => x.age < 30).reduce((a, x) => a + x.left, 0), color: 'var(--pop-mint)' },
    { label: '30 to 60 days', value: recv.filter((x) => x.age >= 30 && x.age < 60).reduce((a, x) => a + x.left, 0), color: 'var(--pop-butter)' },
    { label: 'Over 60 days', value: recv.filter((x) => x.age >= 60).reduce((a, x) => a + x.left, 0), color: 'var(--danger)' },
  ]
  const recvTotal = buckets.reduce((a, b) => a + b.value, 0)
  const low = lowStock(s).sort((a, b) => a.onHand / a.min - b.onHand / b.min)

  const weekItems: Record<string, number> = { ...t.items }
  s.history.slice(-6).forEach((d) => Object.entries(d.items).forEach(([k, v]) => (weekItems[k] = (weekItems[k] ?? 0) + v)))
  const top = Object.entries(weekItems)
    .map(([id, q]) => ({ item: s.menu.find((x) => x.id === id), q }))
    .filter((x) => x.item)
    .sort((a, b) => b.q * b.item!.price - a.q * a.item!.price)
    .slice(0, 6)

  return (
    <div className="a-page">
      <header className="a-page-head">
        <div>
          <h1>
            {greeting()}, {person.name.split(' ')[0]}
          </h1>
          <p>
            {fmtDateLong(new Date())}. {live.length} tables are in, with {guestsIn} guests.
          </p>
        </div>
        <div className="a-actions">
          <Link href="/reports" className="m-btn m-btn-secondary">
            <span className="m-btn-label">
              <ChartColumn aria-hidden="true" />
              Reports
            </span>
          </Link>
          <Link href="/orders?new=1" className="m-btn m-btn-primary">
            <span className="m-btn-label">
              <Plus aria-hidden="true" />
              New order
            </span>
          </Link>
        </div>
      </header>

      {pending.length > 0 && (
        <div className="a-banner is-accent">
          <ShieldCheck aria-hidden="true" />
          <span className="a-grow">
            {owner ? `${pending.length} request${pending.length > 1 ? 's wait' : ' waits'} for your approval: ` : `${pending.length} request${pending.length > 1 ? 's are' : ' is'} with the owner: `}
            <span className="a-muted">{pending.map((p) => p.title).join(' · ')}</span>
          </span>
          <Link href="/approvals" className="m-btn m-btn-secondary m-btn-xs">
            <span className="m-btn-label">{owner ? 'Review' : 'See requests'}</span>
          </Link>
        </div>
      )}

      <div className="a-grid">
        <div className="a-span-3">
          <Stat label="Sales today" icon={<Banknote />} value={m(animated)} delta={lastWeek ? pct(t.sales, pace(lastWeek.sales)) : undefined} foot={<span>vs last {lastDay} at this hour</span>} />
        </div>
        <div className="a-span-3">
          <Stat label="Bills" icon={<Receipt />} value={t.paid.length} delta={lastWeek ? pct(t.paid.length, pace(lastWeek.bills)) : undefined} foot={<span>{s.tabs.filter((x) => x.status !== 'paid' && x.status !== 'voided').length} still open</span>} />
        </div>
        <div className="a-span-3">
          <Stat label="Average bill" icon={<Wallet />} value={m(avgBill)} delta={lastAvg ? pct(avgBill, lastAvg) : undefined} foot={<span>vs {m(lastAvg)} last {lastDay}</span>} />
        </div>
        <div className="a-span-3">
          <Stat label="Covers" icon={<Users />} value={t.covers} delta={lastWeek ? pct(t.covers, pace(lastWeek.covers)) : undefined} foot={<span>{guestsIn} guests seated now</span>} />
        </div>

        <div className="a-span-8">
          <section className="a-card" aria-label="Sales, last 30 days">
            <div className="a-chart-head">
              <div>
                <span className="a-stat-label">Sales, last 30 days</span>
                <div className="a-stat-value">{m(sum30)}</div>
              </div>
              <div className="a-chart-meta">
                <Delta value={pct(sum30, sumPrev)} />
                <span>vs the 30 days before</span>
              </div>
            </div>
            <AreaChart data={chart} prev={prevChart} labels={labels} height={288} format={m} label="Daily sales for the last 30 days, with the 30 days before as a dashed line" curLabel="Sales" prevLabel="30 days before" />
          </section>
        </div>
        <div className="a-span-4">
          <Card title="How guests paid" sub="Today's paid bills">
            <Gauge data={METHODS.map((k, i) => ({ value: t.byMethod[k], color: MIX[i] }))} label={METHODS.map((k) => `${methodLabel(k)} ${m(t.byMethod[k])}`).join(', ')}>
              <span className="a-stat-label">Collected today</span>
              <strong>{m(t.sales)}</strong>
              <span className="a-small a-faint">{t.paid.length} bills</span>
            </Gauge>
            <div className="a-legend">
              {METHODS.map((k, i) => (
                <div key={k} className="a-legend-row">
                  <i style={{ background: MIX[i] }} />
                  <span>{methodLabel(k)}</span>
                  <b>{m(t.byMethod[k])}</b>
                  <em>{t.sales ? Math.round((t.byMethod[k] / t.sales) * 100) : 0}%</em>
                </div>
              ))}
            </div>
            <div className="a-between a-small" style={{ paddingTop: 16, boxShadow: 'inset 0 1px 0 var(--line)' }}>
              <span className="a-muted">{owner ? 'Cash in drawer' : 'Cash payments'}</span>
              <span className="a-strong a-num">{owner ? m(expectedCash(s)) : t.paid.flatMap((x) => x.payments).filter((p) => p.method === 'cash').length}</span>
            </div>
            <span className="a-small a-faint" style={{ marginTop: -12 }}>{shift ? `Shift open since ${fmtTime(shift.openedAt)}` : 'No cash shift open'}</span>
          </Card>
        </div>

        <div className="a-span-8">
          <Card title="Needs attention on the floor" sub="Guest requests, bills asked and tables seated over 75 minutes" href="/floor" hrefLabel="Open floor" flush>
            {attention.length === 0 ? (
              <Empty art="bell" title="The floor is calm." body="Requests from guest phones and bill calls show up here the moment they arrive." />
            ) : (
              <div className="a-list">
                {attention.slice(0, 5).map((x) => {
                  const tab = s.tabs.find((z) => z.id === x.tabId)
                  const req = x.request
                  return (
                    <div key={x.id} className="a-list-row">
                      <span className={`a-ico-disc ${req ? 't-sky' : x.state === 'bill_requested' ? 't-accent' : ''}`}>{req?.kind === 'water' ? <Droplets /> : req?.kind === 'waiter' ? <HandPlatter /> : req ? <Receipt /> : <BellRing />}</span>
                      <div className="a-cell-main a-grow">
                        <strong>
                          Table {x.label}
                          {req ? ` asks for ${req.kind === 'water' ? 'water' : req.kind === 'waiter' ? 'a waiter' : 'the bill'}` : x.state === 'bill_requested' ? ' asked for the bill' : ' is running long'}
                        </strong>
                        <span>
                          {x.guests} guests · seated {x.seatedAt ? mins(x.seatedAt) : ''} · {x.server}
                          {req ? ` · ${since(req.at)}` : ''}
                        </span>
                      </div>
                      {tab && <span className="a-num a-strong">{m(tabTotals(s, tab).total)}</span>}
                      <Status c={stateColor[x.state]} live>
                        {stateWord[x.state]}
                      </Status>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>
        </div>
        <div className="a-span-4">
          <Card title="Floor now" sub={`${guestsIn} guests at ${live.length} tables`} href="/floor" hrefLabel="Floor">
            <div className="a-stat-value">
              {live.length}
              <small> of {s.tables.length} tables in use</small>
            </div>
            <TickBar items={floor.map((x) => ({ color: x.state === 'free' ? 'var(--surface-3)' : stateColor[x.state], label: `Table ${x.label}: ${stateWord[x.state]}` }))} label={floorCounts.map((x) => `${x.n} ${stateWord[x.st].toLowerCase()}`).join(', ')} />
            <div className="a-states">
              {floorCounts.map((x) => (
                <span key={x.st}>
                  <i className="a-dot" style={{ background: x.st === 'free' ? 'var(--surface-3)' : stateColor[x.st], boxShadow: x.st === 'free' ? 'inset 0 0 0 1px var(--line-strong)' : undefined }} />
                  {stateWord[x.st]}
                  <b>{x.n}</b>
                </span>
              ))}
            </div>
          </Card>
        </div>

        <div className="a-span-7">
          <Card title="Busy hours" sub="Average sales an hour over the last 4 weeks">
            <div className="a-peak">
              <div>
                <strong>
                  {DAY_LONG[DAYS[peak.r]]}, {hourLabel(openHours[peak.c])} to {hourLabel(openHours[peak.c] + 1)}
                </strong>
                <span>Busiest hour, {m(heat[peak.r][peak.c])} on average</span>
              </div>
              <div className="a-right">
                <strong>{m(avgHour)}</strong>
                <span>An average open hour</span>
              </div>
            </div>
            <Heatmap rows={DAYS.map((d) => DAY_SHORT[d])} cols={openHours.map(hourLabel)} values={heat} format={m} label="Average sales by weekday and hour" />
          </Card>
        </div>
        <div className="a-span-5">
          <Card title="Today by hour" sub={`Bars are today. Shadows are last ${lastDay}.`}>
            <div className="a-peak">
              <div>
                <strong>{m(Math.max(...openHours.map((h) => t.hours[h])))}</strong>
                <span>Best hour today so far</span>
              </div>
              <div className="a-row-s a-small a-muted">
                <Clock aria-hidden="true" style={{ width: 16, height: 16 }} />
                Open {s.settings.opensAt} to {s.settings.closesAt}
              </div>
            </div>
            <Bars
              height={232}
              data={openHours.map((h) => ({ label: hourLabel(h), tip: `${hourLabel(h)} to ${hourLabel(h + 1)}`, value: t.hours[h], compare: lastWeek?.hours?.[h] ?? 0 }))}
              highlight={openHours.indexOf(nowH) >= 0 ? openHours.indexOf(nowH) : undefined}
              format={m}
              curLabel="Today"
              compareLabel={`Last ${lastDay}`}
              label={`Sales by hour today against last ${lastDay}`}
            />
          </Card>
        </div>

        <div className="a-span-4">
          <Card title="To pay this week" sub={`${m(dueTotal)} across ${dueSoon.length} bills${overdue ? `, ${m(overdue)} late` : ''}`} href="/payables" flush>
            <div className="a-list">
              {dueSoon.slice(0, 5).map(({ p, paid, st }) => (
                <div key={p.id} className="a-list-row">
                  <i className="a-dot" style={{ background: st === 'overdue' ? 'var(--danger)' : daysFrom(p.dueAt) <= 2 ? 'var(--pop-butter)' : 'var(--surface-3)' }} />
                  <div className="a-cell-main a-grow">
                    <strong className="a-ellipsis">{p.vendor}</strong>
                    <span className={st === 'overdue' ? 'a-danger' : ''}>{dueText(p.dueAt)}</span>
                  </div>
                  <span className="a-num a-strong">{m(p.amount - paid)}</span>
                </div>
              ))}
              {dueSoon.length === 0 && <Empty title="Nothing due this week." body="Rent, utilities and supplier bills due in the next 7 days appear here." />}
            </div>
          </Card>
        </div>
        <div className="a-span-4">
          <Card title="To collect" sub="Owed by credit customers, by age" href="/receivables">
            <div className="a-stat-value">{m(recvTotal)}</div>
            <Mix data={buckets} format={m} />
          </Card>
        </div>
        <div className="a-span-4">
          <Card title="Running low" sub={`${low.length} items under their minimum`} href="/stock">
            {low.length === 0 ? (
              <Empty title="Stock is healthy." body="Items fall into this list when they drop below their minimum level." />
            ) : (
              <div className="a-stack-s" style={{ gap: 18 }}>
                {low.slice(0, 5).map((i) => (
                  <div key={i.id} className="a-hbar">
                    <span className="a-ellipsis">{i.name}</span>
                    <span className="a-num a-small">
                      <span className="a-danger a-strong">{i.onHand}</span>
                      <span className="a-muted">
                        {' '}
                        of {i.min} {i.unit}
                      </span>
                    </span>
                    <div className="a-hbar-track">
                      <i style={{ width: `${Math.min(100, (i.onHand / Math.max(i.min, 0.01)) * 100)}%`, background: 'var(--danger)' }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="a-span-5">
          <Card title="Top sellers" sub="Last 7 days, by sales" href="/reports" hrefLabel="Reports">
            <HBars data={top.map((x) => ({ label: x.item!.name, value: x.q * x.item!.price, sub: `${x.q} sold` }))} format={m} chunks={24} />
          </Card>
        </div>

        <div className="a-span-7">
          <Card title="Recent activity" sub={owner ? 'Everything sensitive, as it happens' : 'Your own actions'} href="/audit" hrefLabel="Audit log" flush>
            <div className="a-list">
              {s.events
                .filter((e) => owner || e.actor === person.name)
                .slice(0, 6)
                .map((e) => (
                  <div key={e.id} className="a-list-row">
                    <ActionTag action={e.action} />
                    <div className="a-cell-main a-grow">
                      <strong className="a-ellipsis">
                        {e.target}
                        {e.detail ? <span className="a-muted" style={{ fontWeight: 400 }}> · {e.detail}</span> : null}
                      </strong>
                      <span>
                        {e.actor}
                        {e.reason ? ` · “${e.reason}”` : ''}
                      </span>
                    </div>
                    <span className="a-small a-muted a-num" style={{ whiteSpace: 'nowrap' }}>
                      {since(e.at)}
                    </span>
                  </div>
                ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
