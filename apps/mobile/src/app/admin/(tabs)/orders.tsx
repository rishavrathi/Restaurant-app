import { useState } from 'react'
import { ScrollView, View } from 'react-native'
import { router } from 'expo-router'
import { Plus } from 'lucide-react-native'
import { channelLabel, useStore } from '@resto/core'
import type { Channel } from '@resto/core'
import { AdminActions } from '@/components/admin'
import { Button, Card, Empty, Screen, Segmented, T } from '@/components'
import { useTick } from '@/lib/hooks'
import { OrderCard } from '@/views/admin/orders/order-card'
import { Requests } from '@/views/admin/orders/requests'
import { stage, type Stage } from '@/views/admin/orders/shared'

const STAGES: { value: 'all' | Stage; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'new', label: 'New' },
  { value: 'cooking', label: 'Cooking' },
  { value: 'ready', label: 'Ready' },
  { value: 'served', label: 'Served' },
]

const HINT: Record<Stage, string> = {
  new: 'Sent to the kitchen, not started',
  cooking: 'The kitchen has started',
  ready: 'Waiting at the pass',
  served: 'Everything delivered',
}

export default function Orders() {
  useTick()
  const s = useStore()
  const [view, setView] = useState<'board' | 'requests'>('board')
  const [channel, setChannel] = useState<'all' | Channel>('all')
  const [state, setState] = useState<'all' | Stage>('all')
  const open = s.tabs.filter((t) => t.kind === 'bill' && t.status !== 'paid' && t.status !== 'voided' && t.lines.length > 0 && (channel === 'all' || t.channel === channel))
  const list = open.filter((t) => state === 'all' || stage(t) === state).sort((a, b) => a.openedAt.localeCompare(b.openedAt))
  const requests = s.tables.filter((t) => t.request)
  const newOrder = () => router.push('/admin/order-new')
  return (
    <Screen title="Orders" sub="Every open order across tables, the counter, takeaway and phone. Guests order from their phones; you can add orders here." actions={<AdminActions />}>
      <Button variant="primary" label="New order" icon={(p) => <Plus {...p} />} onPress={newOrder} block />
      <Segmented label="View" block value={view} onChange={setView} items={[{ value: 'board', label: 'Order board', count: open.length }, { value: 'requests', label: 'Guest requests', count: requests.length }]} />
      {view === 'board' ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: 16 }}>
            <Segmented label="Channel" value={channel} onChange={setChannel} items={[{ value: 'all', label: 'All' }, ...(['dine_in', 'takeaway', 'counter', 'phone'] as const).map((c) => ({ value: c, label: channelLabel(c) }))]} />
          </ScrollView>
          <Segmented label="State" block value={state} onChange={setState} items={STAGES} />
          {open.length === 0 ? (
            <Card>
              <Empty art="ticket" title="No open orders." body="Orders from guest phones and from this screen land here and move across as the kitchen works." />
            </Card>
          ) : list.length === 0 ? (
            <T v="bodyS" c="ink-muted">{state === 'all' ? '' : `${HINT[state]}.`}</T>
          ) : (
            <View style={{ gap: 12 }}>
              {list.map((t) => <OrderCard key={t.id} t={t} />)}
            </View>
          )}
        </>
      ) : (
        <Requests />
      )}
    </Screen>
  )
}
