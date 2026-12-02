import { View } from 'react-native'
import Animated from 'react-native-reanimated'
import { Tabs } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CalendarDays, Home, Receipt, UserRound, UtensilsCrossed } from '@/components/icons'
import { activeOrders, unseenOffers } from '@resto/core'
import { fonts, radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { T } from '@/components'
import { useUser } from '@/lib/session'
import { useCart } from '@/lib/cart'
import { haptic } from '@/lib/hooks'

type Icon = typeof Home

function TabIcon({ icon: I, focused, label, badge }: { icon: Icon; focused: boolean; label: string; badge?: number }) {
  const { c } = useTheme()
  const ink = focused ? c.ink : c['ink-faint']
  return (
    <View style={{ width: 72, alignItems: 'center', gap: 4 }}>
      <Animated.View style={{ width: 56, height: 30, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? c['surface-3'] : c.canvas, transitionProperty: 'backgroundColor', transitionDuration: 180 }}>
        <I size={21} color={ink} strokeWidth={focused ? 2.2 : 1.8} />
        {badge ? (
          <View style={{ position: 'absolute', top: -2, right: 8, minWidth: 16, height: 16, paddingHorizontal: 4, borderRadius: 8, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
            <T v="caption" color={c['on-accent']} style={{ fontFamily: fonts.medium, fontSize: 10, lineHeight: 12 }}>{badge > 9 ? '9+' : badge}</T>
          </View>
        ) : null}
      </Animated.View>
      <T v="caption" color={ink} style={{ fontFamily: focused ? fonts.medium : fonts.regular, fontSize: 11, lineHeight: 14 }} numberOfLines={1}>{label}</T>
    </View>
  )
}

export default function UserTabs() {
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const { s, user } = useUser()
  const cart = useCart().reduce((a, l) => a + l.qty, 0)
  const live = user ? activeOrders(s, user).length : 0
  const offers = user ? unseenOffers(user) : 0
  const badge = (n: number) => (n > 0 ? n : undefined)
  const tab = (title: string, icon: Icon, n?: number, a11y?: string) => ({
    title,
    tabBarAccessibilityLabel: a11y ?? title,
    tabBarIcon: ({ focused }: { focused: boolean }) => <TabIcon icon={icon} focused={focused} label={title} badge={n} />,
  })
  return (
    <Tabs
      screenListeners={{ tabPress: () => haptic.select() }}
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        sceneStyle: { backgroundColor: c.canvas },
        tabBarShowLabel: false,
        tabBarStyle: { height: 62 + insets.bottom, paddingTop: 8, paddingBottom: insets.bottom, backgroundColor: c.canvas, borderTopWidth: 1, borderTopColor: c.line, elevation: 0, shadowOpacity: 0 },
        tabBarItemStyle: { alignItems: 'center', justifyContent: 'center' },
      }}
    >
      <Tabs.Screen name="index" options={tab('Home', Home, badge(offers), offers ? `Home, ${offers} new offers` : undefined)} />
      <Tabs.Screen name="menu" options={tab('Menu', UtensilsCrossed, badge(cart), cart ? `Menu, ${cart} in your order` : undefined)} />
      <Tabs.Screen name="orders" options={tab('Orders', Receipt, badge(live), live ? `Orders, ${live} live` : undefined)} />
      <Tabs.Screen name="visit" options={tab('Visit', CalendarDays)} />
      <Tabs.Screen name="me" options={tab('Me', UserRound)} />
    </Tabs>
  )
}
