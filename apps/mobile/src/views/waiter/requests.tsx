import { radius } from '@resto/tokens'
import { View } from 'react-native'
import { Check, Hand, GlassWater, Receipt } from 'lucide-react-native'
import { ackRequest, since as ago, useStore, type GuestRequestKind } from '@resto/core'
import { Button, Card, Empty, T } from '@/components'
import { toast } from '@/components/overlay'
import { haptic, mix, useTick } from '@/lib/hooks'
import { useTheme } from '@/theme'
import { WaiterScreen } from './head'

const KIND = {
  water: { Icon: GlassWater, ask: 'water' },
  waiter: { Icon: Hand, ask: 'a waiter' },
  bill: { Icon: Receipt, ask: 'the bill' },
} satisfies Record<GuestRequestKind, { Icon: typeof Hand; ask: string }>

export function Requests() {
  const s = useStore()
  const { c } = useTheme()
  useTick()
  const rows = s.tables.flatMap((t) => (t.request ? [{ t, r: t.request }] : [])).sort((a, b) => a.r.at.localeCompare(b.r.at))
  return (
    <WaiterScreen title="Requests">
      {rows.length === 0 ? (
        <Empty art="bell" title="No one is waiting on you." body="When a guest asks for water, a waiter or the bill, it shows up here, oldest first." />
      ) : (
        <View style={{ gap: 12 }}>
          {rows.map(({ t, r }) => {
            const { Icon, ask } = KIND[r.kind]
            return (
              <Card key={t.id}>
                <View style={{ gap: 16 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                    <View style={{ width: 56, height: 56, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: mix(c['pop-sky'], c.surface, 0.18) }}>
                      <Icon size={26} color={c['pop-sky']} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <T v="cardTitle">Table {t.label} asks for {ask}</T>
                      <T v="bodyS" c="ink-muted" tabular>{ago(r.at)}{r.acked ? ' · on it' : ''}</T>
                    </View>
                  </View>
                  {r.acked ? (
                    <Button size="lg" variant="secondary" block label="Close" icon={(p) => <Check {...p} />} accessibilityLabel={`Close request at Table ${t.label}`} onPress={() => { ackRequest(t.id, true); haptic.success(); toast(`Request at Table ${t.label} closed.`) }} />
                  ) : (
                    <Button size="lg" variant="primary" block label="Acknowledge" accessibilityLabel={`Acknowledge request at Table ${t.label}`} onPress={() => { ackRequest(t.id); haptic.light(); toast(`Request at Table ${t.label} acknowledged.`) }} />
                  )}
                </View>
              </Card>
            )
          })}
        </View>
      )}
    </WaiterScreen>
  )
}
