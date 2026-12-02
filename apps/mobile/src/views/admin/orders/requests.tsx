import { View } from 'react-native'
import { Check, Droplets, HandPlatter, Receipt } from 'lucide-react-native'
import { ackRequest, since, useStore } from '@resto/core'
import { Button, Empty, ListCard, Row, T, toast } from '@/components'
import { Card } from '@/components'
import { useTheme } from '@/theme'
import { alpha } from '@/lib/hooks'

export function Requests() {
  const s = useStore()
  const { c } = useTheme()
  const list = s.tables.filter((t) => t.request)
  if (!list.length) return <Card><Empty art="bell" title="No requests right now." body="When a guest taps for water, a waiter or the bill, it shows up here and on the waiters' phones." /></Card>
  return (
    <ListCard>
      {list.map((t, i) => {
        const r = t.request!
        const Icon = r.kind === 'water' ? Droplets : r.kind === 'waiter' ? HandPlatter : Receipt
        return (
          <Row
            key={t.id}
            last={i === list.length - 1}
            left={<View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: alpha(c['pop-sky'], 0.18) }}><Icon size={20} color={c.ink} /></View>}
            title={`Table ${t.label} asks for ${r.kind === 'water' ? 'water' : r.kind === 'waiter' ? 'a waiter' : 'the bill'}`}
            sub={`${since(r.at)} · ${t.server}${r.acked ? ' is on it' : ''}`}
            right={
              <View style={{ gap: 8, alignItems: 'flex-end' }}>
                {!r.acked ? <Button size="sm" label="Acknowledge" onPress={() => ackRequest(t.id)} accessibilityLabel={`Acknowledge request at Table ${t.label}`} /> : null}
                <Button size="sm" variant="ghost" label="Close request" icon={(p) => <Check {...p} />} onPress={() => { ackRequest(t.id, true); toast(`Request at Table ${t.label} closed.`) }} accessibilityLabel={`Close request at Table ${t.label}`} />
              </View>
            }
          />
        )
      })}
    </ListCard>
  )
}
