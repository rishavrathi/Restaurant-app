import { fonts, size } from '@resto/tokens'
import { Redirect, Tabs } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BellRing, HandPlatter, LayoutGrid } from 'lucide-react-native'
import { readyToDeliver } from '@resto/core'
import { useTheme } from '@/theme'
import { useMe } from '@/lib/session'

export default function WaiterLayout() {
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const { s, person, views } = useMe()
  if (!person || !views.includes('waiter')) return <Redirect href="/" />
  const ready = readyToDeliver(s).length
  const asks = s.tables.filter((t) => t.request && !t.request.acked).length
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: c.canvas },
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c['ink-muted'],
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: size.sm },
        tabBarStyle: { backgroundColor: c.canvas, borderTopColor: c.line, borderTopWidth: 1, height: 56 + insets.bottom, paddingBottom: insets.bottom },
        tabBarBadgeStyle: { backgroundColor: c.accent, color: c['on-accent'], fontFamily: fonts.medium },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Deliver', tabBarBadge: ready || undefined, tabBarIcon: ({ color, size }) => <HandPlatter color={color} size={size} /> }} />
      <Tabs.Screen name="requests" options={{ title: 'Requests', tabBarBadge: asks || undefined, tabBarIcon: ({ color, size }) => <BellRing color={color} size={size} /> }} />
      <Tabs.Screen name="tables" options={{ title: 'Tables', tabBarIcon: ({ color, size }) => <LayoutGrid color={color} size={size} /> }} />
    </Tabs>
  )
}
