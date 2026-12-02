import { Tabs } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Armchair, ClipboardList, LayoutDashboard, Menu, Receipt } from 'lucide-react-native'
import { useStore } from '@resto/core'
import { fonts, type } from '@resto/tokens'
import { useTheme } from '@/theme'

const ACTIVE = ['sent', 'preparing', 'ready', 'held']

export default function AdminTabs() {
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const s = useStore()
  const requests = s.tables.filter((t) => t.request && !t.request.acked).length
  const orders = s.tabs.filter((t) => t.status !== 'paid' && t.status !== 'voided' && t.lines.some((l) => ACTIVE.includes(l.state))).length
  const approvals = s.approvals.filter((a) => a.status === 'pending').length
  const badge = (n: number) => (n > 0 ? n : undefined)
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: c.canvas },
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c['ink-muted'],
        tabBarStyle: { backgroundColor: c.canvas, borderTopWidth: 1, borderTopColor: c.line, height: 56 + insets.bottom, paddingBottom: insets.bottom },
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: type.label.fontSize },
        tabBarBadgeStyle: { backgroundColor: c.accent, color: c['on-accent'], fontFamily: fonts.medium },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Today', tabBarIcon: ({ color, size }) => <LayoutDashboard color={color} size={size} /> }} />
      <Tabs.Screen name="floor" options={{ title: 'Floor', tabBarBadge: badge(requests), tabBarIcon: ({ color, size }) => <Armchair color={color} size={size} /> }} />
      <Tabs.Screen name="orders" options={{ title: 'Orders', tabBarBadge: badge(orders), tabBarIcon: ({ color, size }) => <ClipboardList color={color} size={size} /> }} />
      <Tabs.Screen name="bills" options={{ title: 'Bills', tabBarIcon: ({ color, size }) => <Receipt color={color} size={size} /> }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarBadge: badge(approvals), tabBarIcon: ({ color, size }) => <Menu color={color} size={size} /> }} />
    </Tabs>
  )
}
