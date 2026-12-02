import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { router, type Href } from 'expo-router'
import { channelLabel, fmtTime, isToday, tabTotals, useStore } from '@resto/core'
import { AdminActions } from '@/components/admin'
import { Card, Empty, ListCard, Row, Screen, SearchInput, Segmented, Status, T } from '@/components'
import { useMoney } from '@/lib/money'
import { STATUS } from '@/views/admin/bills/shared'

export default function Bills() {
  const s = useStore()
  const { m } = useMoney()
  const [view, setView] = useState<'open' | 'paid' | 'credit'>('open')
  const [q, setQ] = useState('')
  const lists = useMemo(
    () => ({
      open: s.tabs.filter((t) => t.kind === 'bill' && !['paid', 'voided'].includes(t.status) && t.lines.length > 0),
      paid: s.tabs.filter((t) => t.kind === 'bill' && t.status === 'paid' && t.closedAt && isToday(t.closedAt)),
      credit: s.tabs.filter((t) => t.kind === 'credit_note'),
    }),
    [s.tabs],
  )
  const k = q.toLowerCase()
  const list = lists[view]
    .filter((t) => !k || String(t.billNo ?? '').includes(k) || String(t.no).includes(k) || (t.tableLabel ?? '').toLowerCase().includes(k) || (t.name ?? '').toLowerCase().includes(k))
    .sort((a, b) => (b.closedAt ?? b.openedAt).localeCompare(a.closedAt ?? a.openedAt))
  const paidSum = lists.paid.reduce((a, t) => a + tabTotals(s, t).total, 0)
  return (
    <Screen title="Bills" sub={`${lists.open.length} open, ${lists.paid.length} paid today for ${m(paidSum)}. A paid bill never changes. Corrections are credit notes.`} actions={<AdminActions />}>
      <Segmented
        label="Bills"
        block
        value={view}
        onChange={setView}
        items={[
          { value: 'open', label: 'Open', count: lists.open.length },
          { value: 'paid', label: 'Paid today', count: lists.paid.length },
          { value: 'credit', label: 'Credit notes', count: lists.credit.length },
        ]}
      />
      <SearchInput value={q} onChange={setQ} placeholder="Bill number, table or name" />
      {list.length === 0 ? (
        <Card>
          <Empty art="ticket" title={view === 'open' ? 'No open bills.' : view === 'paid' ? 'No bills paid yet today.' : 'No credit notes.'} body={view === 'credit' ? 'Refunds on paid bills become credit notes once the owner approves them.' : 'Bills appear as soon as a table or counter order has items.'} />
        </Card>
      ) : (
        <ListCard>
          {list.map((t, i) => {
            const tot = tabTotals(s, t)
            const [word, token] = STATUS[t.status]!
            const who = t.tableLabel ? `Table ${t.tableLabel}` : t.name
            return (
              <Row
                key={t.id}
                last={i === list.length - 1}
                minHeight={72}
                title={`${t.billNo ? `#${t.billNo}` : `Order #${t.no}`}${who ? ` · ${who}` : ''}`}
                sub={`${channelLabel(t.channel)} · ${fmtTime(t.closedAt ?? t.openedAt)}`}
                meta={<View style={{ marginTop: 4 }}><Status token={t.kind === 'credit_note' ? 'pop-lilac' : token} size="sm">{t.kind === 'credit_note' ? 'Credit note' : word}</Status></View>}
                right={
                  <View style={{ alignItems: 'flex-end', gap: 2 }}>
                    <T v="numeric" tabular>{m(tot.total)}</T>
                    {t.kind === 'bill' && t.status !== 'paid' ? (
                      <T v="caption" tabular c={tot.due > 0 ? 'danger' : 'ink-muted'}>{tot.paid > 0 ? `Paid ${m(tot.paid)} · ` : ''}Due {m(tot.due)}</T>
                    ) : t.kind === 'bill' ? (
                      <T v="caption" c="success">Paid</T>
                    ) : null}
                  </View>
                }
                onPress={() => router.push(`/admin/bill/${t.id}` as Href)}
                accessibilityLabel={`Open ${t.billNo ? `bill ${t.billNo}` : `order ${t.no}`}`}
              />
            )
          })}
        </ListCard>
      )}
    </Screen>
  )
}
