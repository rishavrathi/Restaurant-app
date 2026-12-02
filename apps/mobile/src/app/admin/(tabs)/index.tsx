import type { ReactNode } from 'react'
import { View } from 'react-native'
import { router, type Href } from 'expo-router'
import { BellRing, Clock, Droplets, HandPlatter, Receipt, Users, Wallet } from 'lucide-react-native'
import { useStore, tabTotals, me, isOwner, lowStock, paidOf, dueStatus, expectedCash, methodLabel, stateWord, stateToken, payTone, todayClearance } from '@resto/core'
import { fmtDate, fmtDateLong, fmtTime, fmtWeekday, mins, dueText, since, daysFrom, hourLabel } from '@resto/core'
import { ActionTag, AreaChart, Banner, Bars, Button, Card, Delta, Empty, HBars, Heatmap, Mix, Row, Screen, Sparkline, Stat, Status, T, useTone } from '@/components'
import { AdminActions } from '@/components/admin'
import { useTheme } from '@/theme'
import { useLayout, useTick } from '@/lib/hooks'
import { useCountUp, useMoney } from '@/lib/money'
import { DAYS, DAY_LONG, DAY_SHORT, FLOOR_ORDER, METHODS, greeting, pct, today } from '@/views/admin/dashboard/data'
import { EndOfDay } from '@/views/admin/dashboard/eod'

const go = (href: string) => router.push(href as Href)

function More({ label, href }: { label: string; href: string }) {
  return <Button label={label} variant="ghost" size="sm" onPress={() => go(href)} />
}

function Disc({ tone, children }: { tone?: string; children: ReactNode }) {
  const { c } = useTheme()
  const col = tone ? ((c as Record<string, unknown>)[tone] as string) : c['surface-2']
  return <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: col, alignItems: 'center', justifyContent: 'center' }}>{children}</View>
}

function Pair({ children }: { children: ReactNode[] }) {
  return <View style={{ flexDirection: 'row', gap: 12 }}>{children}</View>
}

export default function Dashboard() {
  useTick()
  const s = useStore()
  const { c } = useTheme()
  const toneOf = useTone()
  const { m } = useMoney()
  const { cardPadding } = useLayout()
  const person = me(s)!
  const owner = isOwner(s)
  const t = today(s)
  const animated = useCountUp(t.sales)

  const lastWeek = s.history[s.history.length - 7]
  const lastDay = lastWeek ? fmtWeekday(lastWeek.date) : 'week'
  const [oh, om] = s.settings.opensAt.split(':').map(Number)
  const ch = Number(s.settings.closesAt.split(':')[0])
  const openHours = Array.from({ length: ch - oh! + 1 }, (_, k) => oh! + k)
  const open = new Date()
  open.setHours(oh!, om, 0, 0)
  const fraction = Math.min(1, Math.max(0.05, (Date.now() - open.getTime()) / ((ch - oh! + 0.5) * 3_600_000)))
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
  heat.forEach((row, r) => row.forEach((v, k) => v > heat[peak.r]![peak.c]! && (peak = { r, c: k })))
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
    { label: 'Under 30 days', value: recv.filter((x) => x.age < 30).reduce((a, x) => a + x.left, 0), color: c['pop-mint'] },
    { label: '30 to 60 days', value: recv.filter((x) => x.age >= 30 && x.age < 60).reduce((a, x) => a + x.left, 0), color: c['pop-butter'] },
    { label: 'Over 60 days', value: recv.filter((x) => x.age >= 60).reduce((a, x) => a + x.left, 0), color: c.danger },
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

  const clearance = todayClearance(s)
  const lastSales = lastWeek?.sales
  const cash = t.paid.flatMap((x) => x.payments).filter((p) => p.method === 'cash').length

  return (
    <Screen eyebrow={fmtDateLong(new Date())} title={`${greeting()}, ${person.name.split(' ')[0]}`} sub={`${live.length} tables are in, with ${guestsIn} guests.`} actions={<AdminActions />}>
      {pending.length > 0 && (
        <Banner
          tone="accent"
          body={`${owner ? `${pending.length} request${pending.length > 1 ? 's wait' : ' waits'} for your approval: ` : `${pending.length} request${pending.length > 1 ? 's are' : ' is'} with the owner: `}${pending.map((p) => p.title).join(' · ')}`}
          action={<Button label={owner ? 'Review' : 'See requests'} size="sm" onPress={() => go('/admin/approvals')} />}
        />
      )}

      <Card padded={false}>
        <View style={{ padding: cardPadding, gap: 12 }}>
          <T v="statLabel" c="ink-muted">Sales today</T>
          <T v="displayL" numberOfLines={1} adjustsFontSizeToFit accessibilityLabel={`Sales today ${m(t.sales)}`}>{m(animated)}</T>
          <View style={{ gap: 6 }}>
            {lastWeek ? <Delta value={pct(t.sales, pace(lastWeek.sales))} vs={`vs last ${lastDay} at this hour`} /> : null}
            <Delta value={pct(sum30, sumPrev)} vs="vs the 30 days before" />
          </View>
        </View>
        <Sparkline data={chart} prev={prevChart} height={96} />
      </Card>

      <Pair>
        <Stat label="Bills" icon={<Receipt size={16} color={c['ink-muted']} />} value={String(t.paid.length)} delta={lastWeek ? pct(t.paid.length, pace(lastWeek.bills)) : undefined} foot={`${s.tabs.filter((x) => x.status !== 'paid' && x.status !== 'voided').length} still open`} />
        <Stat label="Covers" icon={<Users size={16} color={c['ink-muted']} />} value={String(t.covers)} delta={lastWeek ? pct(t.covers, pace(lastWeek.covers)) : undefined} foot={`${guestsIn} guests seated now`} />
      </Pair>
      <Pair>
        <Stat label="Average bill" icon={<Wallet size={16} color={c['ink-muted']} />} value={m(avgBill)} delta={lastAvg ? pct(avgBill, lastAvg) : undefined} foot={`vs ${m(lastAvg)} last ${lastDay}`} />
        <Stat label="Open tables" value={String(live.length)} foot={`of ${s.tables.length} tables in use`} />
      </Pair>

      {clearance.closed && <EndOfDay s={s} t={t} lastSales={lastSales} />}

      <Card title="How guests paid" sub="Today's paid bills">
        <Mix data={METHODS.map((k) => ({ label: methodLabel(k), value: t.byMethod[k], color: toneOf(payTone[k]) }))} format={m} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 16, borderTopWidth: 1, borderTopColor: c.line }}>
          <T v="bodyS" c="ink-muted">{owner ? 'Cash in drawer' : 'Cash payments'}</T>
          <T v="bodySM" tabular>{owner ? m(expectedCash(s)) : String(cash)}</T>
        </View>
        <T v="caption" c="ink-muted">{shift ? `Shift open since ${fmtTime(shift.openedAt)}` : 'No cash shift open'}</T>
      </Card>

      <Card title="Sales, last 30 days" sub={m(sum30)}>
        <AreaChart data={chart} prev={prevChart} labels={labels} height={240} format={m} label="Daily sales for the last 30 days, with the 30 days before as a dashed line" curLabel="Sales" prevLabel="30 days before" />
        <View style={{ gap: 4 }}>
          <Delta value={pct(sum30, sumPrev)} vs="vs the 30 days before" />
        </View>
      </Card>

      <Card title="Needs attention on the floor" sub="Guest requests, bills asked and tables seated over 75 minutes" action={<More label="Open floor" href="/admin/floor" />}>
        {attention.length === 0 ? (
          <Empty art="bell" title="The floor is calm." body="Requests from guest phones and bill calls show up here the moment they arrive." />
        ) : (
          <View>
            {attention.slice(0, 5).map((x, i, a) => {
              const tab = s.tabs.find((z) => z.id === x.tabId)
              const req = x.request
              const Ic = req?.kind === 'water' ? Droplets : req?.kind === 'waiter' ? HandPlatter : req ? Receipt : BellRing
              return (
                <Row
                  key={x.id}
                  last={i === a.length - 1}
                  left={<Disc tone={req ? 'pop-sky' : x.state === 'bill_requested' ? 'accent-soft' : undefined}><Ic size={18} color={req ? c['on-pop'] : c.ink} /></Disc>}
                  title={`Table ${x.label}${req ? ` asks for ${req.kind === 'water' ? 'water' : req.kind === 'waiter' ? 'a waiter' : 'the bill'}` : x.state === 'bill_requested' ? ' asked for the bill' : ' is running long'}`}
                  sub={`${x.guests} guests · seated ${x.seatedAt ? mins(x.seatedAt) : ''} · ${x.server}${req ? ` · ${since(req.at)}` : ''}`}
                  right={
                    <View style={{ alignItems: 'flex-end', gap: 6 }}>
                      {tab ? <T v="bodySM" tabular>{m(tabTotals(s, tab).total)}</T> : null}
                      <Status token={stateToken[x.state]} live>{stateWord[x.state]!}</Status>
                    </View>
                  }
                />
              )
            })}
          </View>
        )}
      </Card>

      <Card title="Floor now" sub={`${guestsIn} guests at ${live.length} tables`} action={<More label="Floor" href="/admin/floor" />}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
          <T v="statValue" tabular>{String(live.length)}</T>
          <T v="bodyS" c="ink-muted">{`of ${s.tables.length} tables in use`}</T>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }} accessible accessibilityLabel={floorCounts.map((x) => `${x.n} ${stateWord[x.st]!.toLowerCase()}`).join(', ')}>
          {floor.map((x) => (
            <View key={x.id} style={{ width: 10, height: 24, borderRadius: 3, backgroundColor: x.state === 'free' ? c['surface-3'] : toneOf(stateToken[x.state]!) }} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {floorCounts.map((x) => (
            <Status key={x.st} token={stateToken[x.st]}>{`${stateWord[x.st]} ${x.n}`}</Status>
          ))}
        </View>
      </Card>

      <Card title="Busy hours" sub="Average sales an hour over the last 4 weeks">
        <View style={{ gap: 2 }}>
          <T v="bodySM">{`${DAY_LONG[DAYS[peak.r]!]}, ${hourLabel(openHours[peak.c]!)} to ${hourLabel(openHours[peak.c]! + 1)}`}</T>
          <T v="caption" c="ink-muted">{`Busiest hour, ${m(heat[peak.r]![peak.c]!)} on average`}</T>
        </View>
        <View style={{ gap: 2 }}>
          <T v="bodySM" tabular>{m(avgHour)}</T>
          <T v="caption" c="ink-muted">An average open hour</T>
        </View>
        <Heatmap rows={DAYS.map((d) => DAY_SHORT[d]!)} cols={openHours.map(hourLabel)} values={heat} format={m} label="Average sales by weekday and hour" />
      </Card>

      <Card title="Today by hour" sub={`Bars are today. Shadows are last ${lastDay}.`}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <View style={{ gap: 2 }}>
            <T v="bodySM" tabular>{m(Math.max(...openHours.map((h) => t.hours[h]!)))}</T>
            <T v="caption" c="ink-muted">Best hour today so far</T>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Clock size={16} color={c['ink-muted']} />
            <T v="caption" c="ink-muted">{`Open ${s.settings.opensAt} to ${s.settings.closesAt}`}</T>
          </View>
        </View>
        <Bars
          height={232}
          data={openHours.map((h) => ({ label: hourLabel(h), tip: `${hourLabel(h)} to ${hourLabel(h + 1)}`, value: t.hours[h]!, compare: lastWeek?.hours?.[h] ?? 0 }))}
          highlight={openHours.indexOf(nowH) >= 0 ? openHours.indexOf(nowH) : undefined}
          format={m}
          curLabel="Today"
          compareLabel={`Last ${lastDay}`}
          label={`Sales by hour today against last ${lastDay}`}
        />
      </Card>

      <Card title="To pay this week" sub={`${m(dueTotal)} across ${dueSoon.length} bills${overdue ? `, ${m(overdue)} late` : ''}`} action={<More label="To pay" href="/admin/payables" />}>
        {dueSoon.length === 0 ? (
          <Empty title="Nothing due this week." body="Rent, utilities and supplier bills due in the next 7 days appear here." />
        ) : (
          <View>
            {dueSoon.slice(0, 5).map(({ p, paid, st }, i, a) => (
              <Row
                key={p.id}
                last={i === a.length - 1}
                left={<View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: st === 'overdue' ? c.danger : daysFrom(p.dueAt) <= 2 ? c['pop-butter'] : c['surface-3'] }} />}
                title={p.vendor}
                sub={<T v="caption" c={st === 'overdue' ? 'danger' : 'ink-muted'}>{dueText(p.dueAt)}</T>}
                right={<T v="bodySM" tabular>{m(p.amount - paid)}</T>}
              />
            ))}
          </View>
        )}
      </Card>

      <Card title="To collect" sub="Owed by credit customers, by age" action={<More label="To collect" href="/admin/receivables" />}>
        <T v="statValue" tabular>{m(recvTotal)}</T>
        <Mix data={buckets} format={m} />
      </Card>

      <Card title="Running low" sub={`${low.length} items under their minimum`} action={<More label="Stock" href="/admin/stock" />}>
        {low.length === 0 ? (
          <Empty title="Stock is healthy." body="Items fall into this list when they drop below their minimum level." />
        ) : (
          <View style={{ gap: 18 }}>
            {low.slice(0, 5).map((i) => (
              <View key={i.id} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                  <T v="bodyS" numberOfLines={1} style={{ flex: 1 }}>{i.name}</T>
                  <T v="bodyS" tabular>
                    <T v="bodySM" c="danger" tabular>{String(i.onHand)}</T>
                    <T v="bodyS" c="ink-muted" tabular>{` of ${i.min} ${i.unit}`}</T>
                  </T>
                </View>
                <View style={{ height: 6, borderRadius: 3, backgroundColor: c['surface-3'], overflow: 'hidden' }}>
                  <View style={{ height: 6, width: `${Math.min(100, (i.onHand / Math.max(i.min, 0.01)) * 100)}%`, backgroundColor: c.danger }} />
                </View>
              </View>
            ))}
          </View>
        )}
      </Card>

      <Card title="Top sellers" sub="Last 7 days, by sales" action={<More label="Reports" href="/admin/reports" />}>
        <HBars data={top.map((x) => ({ label: x.item!.name, value: x.q * x.item!.price, sub: `${x.q} sold` }))} format={m} chunks={24} />
      </Card>

      <Card title="Recent activity" sub={owner ? 'Everything sensitive, as it happens' : 'Your own actions'} action={<More label="Audit log" href="/admin/audit" />}>
        <View>
          {s.events
            .filter((e) => owner || e.actor === person.name)
            .slice(0, 6)
            .map((e, i, a) => (
              <Row
                key={e.id}
                last={i === a.length - 1}
                left={<ActionTag action={e.action} />}
                title={`${e.target}${e.detail ? ` · ${e.detail}` : ''}`}
                sub={`${e.actor}${e.reason ? ` · “${e.reason}”` : ''}`}
                right={<T v="caption" c="ink-muted" tabular>{since(e.at)}</T>}
              />
            ))}
        </View>
      </Card>
    </Screen>
  )
}
