import type { ReactNode } from 'react'
import { RefreshControl, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { ChevronLeft, ChevronRight } from 'lucide-react-native'
import { radius, space, touch } from '@resto/tokens'
import { useTheme } from '@/theme'
import { useLayout } from '@/lib/hooks'
import { T } from './text'
import { Press } from './controls'

export function Screen({ title, sub, actions, children, scroll = true, back, eyebrow, refreshing, onRefresh, footer, padTop = true }: { title?: string; sub?: string; actions?: ReactNode; children: ReactNode; scroll?: boolean; back?: boolean | string; eyebrow?: string; refreshing?: boolean; onRefresh?: () => void; footer?: ReactNode; padTop?: boolean }) {
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const { gutter, narrow } = useLayout()
  const head = (title || back || actions) && (
    <View style={{ gap: 12, marginBottom: 8 }}>
      {back ? (
        <Press onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityLabel={typeof back === 'string' ? back : 'Back'} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 40, alignSelf: 'flex-start', marginLeft: -8, paddingHorizontal: 8 }}>
          <ChevronLeft size={20} color={c['ink-muted']} />
          <T v="bodySM" c="ink-muted">{typeof back === 'string' ? back : 'Back'}</T>
        </Press>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
        <View style={{ flex: 1, gap: 4 }}>
          {eyebrow ? <T v="label" c="ink-muted">{eyebrow}</T> : null}
          {title ? <T v={narrow ? 'headlineS' : 'headline'} accessibilityRole="header">{title}</T> : null}
          {sub ? <T v="bodyS" c="ink-muted">{sub}</T> : null}
        </View>
        {actions ? <View style={{ flexDirection: 'row', gap: 8 }}>{actions}</View> : null}
      </View>
    </View>
  )
  const pad: StyleProp<ViewStyle> = { paddingHorizontal: gutter, paddingTop: padTop ? insets.top + space[4] : space[4], paddingBottom: (footer ? space[4] : insets.bottom + 96), gap: space[6] }
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      {scroll ? (
        <ScrollView contentContainerStyle={pad} keyboardShouldPersistTaps="handled" refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={c['ink-muted']} /> : undefined}>
          {head}
          {children}
        </ScrollView>
      ) : (
        <View style={[pad, { flex: 1 }]}>
          {head}
          {children}
        </View>
      )}
      {footer ? <View style={{ paddingHorizontal: gutter, paddingTop: 12, paddingBottom: insets.bottom + 12, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.canvas }}>{footer}</View> : null}
    </View>
  )
}

export function Section({ title, action, children, style }: { title?: string; action?: ReactNode; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ gap: 12 }, style]}>
      {(title || action) && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          {title ? <T v="label" c="ink-muted" accessibilityRole="header">{title}</T> : <View />}
          {action}
        </View>
      )}
      {children}
    </View>
  )
}

export function Row({ title, sub, meta, left, right, onPress, chevron = !!onPress, accessibilityLabel, minHeight = 56, last }: { title: ReactNode; sub?: ReactNode; meta?: ReactNode; left?: ReactNode; right?: ReactNode; onPress?: () => void; chevron?: boolean; accessibilityLabel?: string; minHeight?: number; last?: boolean }) {
  const { c } = useTheme()
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight, paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: c.line }}>
      {left}
      <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
        {typeof title === 'string' ? <T v="bodySM" numberOfLines={2}>{title}</T> : title}
        {sub ? typeof sub === 'string' ? <T v="caption" c="ink-muted" numberOfLines={2}>{sub}</T> : sub : null}
        {meta}
      </View>
      {right}
      {chevron ? <ChevronRight size={18} color={c['ink-faint']} /> : null}
    </View>
  )
  return onPress ? (
    <Press onPress={onPress} scale={0.99} accessibilityLabel={accessibilityLabel}>
      {body}
    </Press>
  ) : (
    body
  )
}

export function ListCard({ children }: { children: ReactNode }) {
  const { c } = useTheme()
  const { cardPadding } = useLayout()
  return <View style={{ backgroundColor: c.surface, borderRadius: radius.md, borderWidth: 1, borderColor: c.line, paddingHorizontal: cardPadding, paddingVertical: 4 }}>{children}</View>
}

export function Grid({ children, min = 150, gap = 12 }: { children: ReactNode; min?: number; gap?: number }) {
  const { width, gutter } = useLayout()
  const cols = Math.max(1, Math.floor((width - gutter * 2 + gap) / (min + gap)))
  const items = Array.isArray(children) ? children.flat().filter(Boolean) : [children]
  const w = (width - gutter * 2 - gap * (cols - 1)) / cols
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
      {items.map((ch, i) => <View key={i} style={{ width: w }}>{ch}</View>)}
    </View>
  )
}

export const minTouch = touch
