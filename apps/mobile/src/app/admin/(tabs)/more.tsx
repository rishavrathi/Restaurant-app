import { View } from 'react-native'
import { router, type Href } from 'expo-router'
import { ArrowUpRight, Bell, CalendarDays, ChartColumn, HandCoins, Landmark, Lock, Package, ScrollText, Settings, ShieldCheck, Star, Truck, UtensilsCrossed, Users, Wallet } from 'lucide-react-native'
import { dueStatus, lowStock, paidOf, useStore, type State } from '@resto/core'
import { radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { ListCard, Row, Screen, Section, T } from '@/components'
import { AdminActions } from '@/components/admin'
import { useMe } from '@/lib/session'

type Icon = typeof Wallet
type Item = { href: string; label: string; icon: Icon; owner?: boolean; danger?: boolean; count?: (s: State) => number }

const GROUPS: { label: string; items: Item[] }[] = [
  { label: 'Overview', items: [{ href: '/admin/approvals', label: 'Approvals', icon: ShieldCheck, count: (s) => s.approvals.filter((a) => a.status === 'pending').length }] },
  { label: 'Service', items: [{ href: '/admin/bookings', label: 'Bookings', icon: CalendarDays }] },
  {
    label: 'Money',
    items: [
      { href: '/admin/cash', label: 'Cash shift', icon: Wallet },
      { href: '/admin/clearance', label: 'Clearance', icon: Landmark },
      { href: '/admin/payables', label: 'To pay', icon: ArrowUpRight, danger: true, count: (s) => s.payables.filter((p) => dueStatus(p.amount, paidOf(p), p.dueAt) === 'overdue').length },
      { href: '/admin/receivables', label: 'To collect', icon: HandCoins },
    ],
  },
  {
    label: 'Kitchen & stock',
    items: [
      { href: '/admin/menu', label: 'Menu', icon: UtensilsCrossed },
      { href: '/admin/stock', label: 'Stock', icon: Package, danger: true, count: (s) => lowStock(s).length },
      { href: '/admin/purchasing', label: 'Purchasing', icon: Truck },
    ],
  },
  {
    label: 'Insights',
    items: [
      { href: '/admin/reports', label: 'Reports', icon: ChartColumn },
      { href: '/admin/guests', label: 'Guests', icon: Star },
    ],
  },
  {
    label: 'Admin',
    items: [
      { href: '/admin/people', label: 'People', icon: Users, owner: true },
      { href: '/admin/audit', label: 'Audit log', icon: ScrollText },
      { href: '/admin/settings', label: 'Settings', icon: Settings, owner: true },
    ],
  },
]

function Count({ n, danger }: { n: number; danger?: boolean }) {
  const { c } = useTheme()
  if (n <= 0) return null
  return (
    <View style={{ minWidth: 24, height: 24, paddingHorizontal: 8, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: danger ? c['danger-soft'] : c.accent }}>
      <T v="caption" tabular color={danger ? c.danger : c['on-accent']}>{n}</T>
    </View>
  )
}

export default function More() {
  const s = useStore()
  const { owner } = useMe()
  const { c } = useTheme()
  const unread = s.notices.filter((n) => !n.read).length
  const go = (href: string) => router.push(href as Href)
  return (
    <Screen title="More" actions={<AdminActions />}>
      {GROUPS.map((g) => (
        <Section key={g.label} title={g.label}>
          <ListCard>
            {g.items.map((it, i) => {
              const n = it.count?.(s) ?? 0
              const Icon = it.icon
              return (
                <Row
                  key={it.href}
                  title={it.label}
                  left={<Icon size={20} color={c['ink-muted']} />}
                  right={
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      {it.owner && !owner ? <Lock size={14} color={c['ink-faint']} /> : null}
                      <Count n={n} danger={it.danger} />
                    </View>
                  }
                  accessibilityLabel={`${it.label}${n ? `, ${n}` : ''}${it.owner && !owner ? ', owner only' : ''}`}
                  last={i === g.items.length - 1}
                  onPress={() => go(it.href)}
                />
              )
            })}
          </ListCard>
        </Section>
      ))}
      <ListCard>
        <Row title="Notifications" left={<Bell size={20} color={c['ink-muted']} />} right={<Count n={unread} />} accessibilityLabel={`Notifications, ${unread} unread`} last onPress={() => go('/admin/notices')} />
      </ListCard>
    </Screen>
  )
}
