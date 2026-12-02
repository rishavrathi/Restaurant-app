import { useState } from 'react'
import { View } from 'react-native'
import { router, type Href } from 'expo-router'
import { Bell, Lock, Plus } from 'lucide-react-native'
import { useStore } from '@resto/core'
import { IconButton } from './controls'
import { Sheet } from './overlay'
import { Row, Screen } from './screen'
import { Card, Empty } from './display'
import { AccountButton } from './account'
import { useTheme } from '@/theme'

export const QUICK: { href: Href; label: string }[] = [
  { href: '/admin/order-new', label: 'New counter order' },
  { href: '/admin/payables?new=1', label: 'Add a bill to pay' },
  { href: '/admin/menu?new=1', label: 'Add a menu item' },
  { href: '/admin/purchasing?new=1', label: 'New purchase order' },
]

export function AdminActions() {
  const s = useStore()
  const { c } = useTheme()
  const [quick, setQuick] = useState(false)
  const unread = s.notices.filter((n) => !n.read).length
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <IconButton label="Quick actions" icon={(p) => <Plus {...p} />} onPress={() => setQuick(true)} />
      <IconButton label="Notifications" badge={unread} icon={(p) => <Bell {...p} />} onPress={() => router.push('/admin/notices')} />
      <AccountButton />
      <Sheet open={quick} onClose={() => setQuick(false)} title="Quick actions">
        <View>
          {QUICK.map((q, i) => (
            <Row
              key={q.label}
              title={q.label}
              left={<Plus size={20} color={c.ink} />}
              last={i === QUICK.length - 1}
              onPress={() => {
                setQuick(false)
                router.push(q.href)
              }}
            />
          ))}
        </View>
      </Sheet>
    </View>
  )
}

export function OwnerOnly({ title }: { title: string }) {
  return (
    <Screen title={title} back="More">
      <Card>
        <Empty icon={(p) => <Lock {...p} />} title={`Only the owner can open ${title.toLowerCase()}.`} body="Ask the owner if something here needs changing. Every change on this page is written to the audit log." />
      </Card>
    </Screen>
  )
}
