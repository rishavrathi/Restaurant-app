import { useEffect, useState, type ReactNode } from 'react'
import { ActivityIndicator, Pressable, ScrollView, View, type PressableProps, type StyleProp, type ViewStyle, type LayoutChangeEvent } from 'react-native'
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming, Easing } from 'react-native-reanimated'
import { Check, Minus, Plus } from '@/components/icons'
import { duration, ease, pressScale, radius, touch, size as fs } from '@resto/tokens'
import { useTheme } from '@/theme'
import { T } from './text'
import { alpha, haptic, mix, onColor } from '@/lib/hooks'

const crisp = { damping: 40, stiffness: 400, mass: 1 }

const APress = Animated.createAnimatedComponent(Pressable)

export type PressProps = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; scale?: number }

export function Press({ style, scale = pressScale, onPressIn, onPressOut, disabled, ...rest }: PressProps) {
  const reduced = useReducedMotion()
  const s = useSharedValue(1)
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }))
  return (
    <APress
      accessibilityRole="button"
      disabled={disabled}
      onPressIn={(e) => {
        if (!reduced) s.set(withTiming(scale, { duration: duration.tap }))
        onPressIn?.(e)
      }}
      onPressOut={(e) => {
        s.set(reduced ? 1 : withTiming(1, { duration: 160, easing: Easing.bezier(...ease.out) }))
        onPressOut?.(e)
      }}
      style={[style, a]}
      {...rest}
    />
  )
}

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'ink' | 'accent'
export type ButtonSize = 'sm' | 'md' | 'lg' | 'xl'
const H: Record<ButtonSize, number> = { sm: 36, md: touch.admin, lg: touch.staff, xl: touch.kitchen }

export type ButtonProps = { label?: string; icon?: (p: { color: string; size: number }) => ReactNode; variant?: ButtonVariant; size?: ButtonSize; loading?: boolean; disabled?: boolean; block?: boolean; onPress?: () => void; done?: string; accessibilityLabel?: string; style?: StyleProp<ViewStyle> }

export function Button({ label, icon, variant = 'secondary', size = 'md', loading, disabled, block, onPress, done, accessibilityLabel, style }: ButtonProps) {
  const { c } = useTheme()
  const [ok, setOk] = useState(false)
  useEffect(() => {
    if (!ok) return
    const t = setTimeout(() => setOk(false), 1400)
    return () => clearTimeout(t)
  }, [ok])
  const press = done
    ? () => {
        onPress?.()
        haptic.success()
        setOk(true)
      }
    : onPress
  const h = H[size]
  const look: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
    primary: { bg: c.ink, fg: c.canvas },
    ink: { bg: c.ink, fg: c.canvas },
    accent: { bg: c.accent, fg: c['on-accent'] },
    secondary: { bg: c.surface, fg: c.ink, border: c['line-strong'] },
    ghost: { bg: 'transparent', fg: c.ink },
    danger: { bg: c['danger-soft'], fg: c.danger, border: alpha(c.danger, 0.22) },
  }
  const l = ok ? { bg: c.success, fg: onColor(c.success) } : disabled ? { bg: c['surface-2'], fg: c['ink-faint'] } : look[variant]
  const iconSize = size === 'sm' ? 16 : 20
  return (
    <Press
      onPress={press}
      hitSlop={size === 'sm' ? 6 : undefined}
      disabled={disabled || loading || ok}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      style={[
        {
          height: h,
          minWidth: h,
          paddingHorizontal: label ? (size === 'sm' ? 14 : 20) : 0,
          borderRadius: radius.pill,
          backgroundColor: l.bg,
          borderWidth: 'border' in l && l.border ? 1 : 0,
          borderColor: 'border' in l ? l.border : undefined,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          alignSelf: block ? 'stretch' : 'flex-start',
        },
        style,
      ]}
    >
      <Animated.View key={ok ? 'ok' : 'idle'} entering={done ? FadeIn.duration(160) : undefined} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, opacity: loading ? 0 : 1 }} accessibilityLiveRegion={done ? 'polite' : undefined}>
        {ok ? <Check size={iconSize} color={l.fg} strokeWidth={2.4} /> : icon?.({ color: l.fg, size: iconSize })}
        {label ? (
          <T v={size === 'xl' ? 'title' : 'button'} color={l.fg} numberOfLines={1}>
            {ok ? done : label}
          </T>
        ) : null}
      </Animated.View>
      {loading && <ActivityIndicator color={l.fg} style={{ position: 'absolute' }} />}
    </Press>
  )
}

export function Switch({ value, onChange, label, disabled }: { value: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  const { c } = useTheme()
  const x = useSharedValue(value ? 1 : 0)
  const reduced = useReducedMotion()
  useEffect(() => {
    x.set(reduced ? (value ? 1 : 0) : withSpring(value ? 1 : 0, crisp))
  }, [value, reduced, x])
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * 16 }] }))
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value, disabled }} disabled={disabled} onPress={() => onChange(!value)} hitSlop={10} style={{ opacity: disabled ? 0.4 : 1 }}>
      <View style={{ width: 40, height: 24, borderRadius: radius.pill, backgroundColor: value ? c.accent : c['surface-3'], borderWidth: value ? 0 : 1, borderColor: c['line-strong'], justifyContent: 'center' }}>
        <Animated.View style={[{ position: 'absolute', left: 3, width: 18, height: 18, borderRadius: 9, backgroundColor: value ? c['on-accent'] : c['ink-muted'] }, knob]} />
      </View>
    </Pressable>
  )
}

export type SegItem<V extends string> = { value: V; label: string; count?: number }

export function Segmented<V extends string>({ value, onChange, items, label, block, height = 40 }: { value: V; onChange: (v: V) => void; items: SegItem<V>[]; label: string; block?: boolean; height?: number }) {
  const { c } = useTheme()
  const [widths, setWidths] = useState<number[]>([])
  const idx = Math.max(0, items.findIndex((i) => i.value === value))
  const left = widths.slice(0, idx).reduce((a, b) => a + b, 0)
  const tx = useSharedValue(0)
  const tw = useSharedValue(0)
  const reduced = useReducedMotion()
  useEffect(() => {
    const w = widths[idx] ?? 0
    const snap = reduced || tw.value === 0
    tx.set(snap ? left : withSpring(left, crisp))
    tw.set(snap ? w : withSpring(w, crisp))
  }, [left, idx, widths, reduced, tx, tw])
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: tx.value }], width: tw.value }))
  const onLayout = (i: number) => (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width
    setWidths((ws) => {
      if (ws[i] === w) return ws
      const n = [...ws]
      n[i] = w
      return n
    })
  }
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} scrollEnabled={!block} contentContainerStyle={block ? { flexGrow: 1 } : undefined} style={{ flexGrow: 0 }}>
      <View accessibilityRole="tablist" accessibilityLabel={label} style={{ flexDirection: 'row', padding: 4, borderRadius: radius.pill, backgroundColor: c['surface-2'], borderWidth: 1, borderColor: c.line, flexGrow: block ? 1 : 0 }}>
        <Animated.View style={[{ position: 'absolute', top: 4, bottom: 4, left: 4, borderRadius: radius.pill, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line }, thumb]} />
        {items.map((it, i) => {
          const on = it.value === value
          return (
            <Pressable key={it.value} onLayout={onLayout(i)} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(it.value)} style={{ flexGrow: block ? 1 : 0, height: height - 8, minHeight: 36, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <T v="bodySM" c={on ? 'ink' : 'ink-muted'} numberOfLines={1}>
                {it.label}
              </T>
              {it.count !== undefined && (
                <View style={{ minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: radius.pill, backgroundColor: c['surface-3'], alignItems: 'center', justifyContent: 'center' }}>
                  <T v="caption" tabular style={{ fontSize: fs.xs, lineHeight: 14 }}>
                    {it.count}
                  </T>
                </View>
              )}
            </Pressable>
          )
        })}
      </View>
    </ScrollView>
  )
}

export const Tabs = Segmented

export function Chip({ label, selected, onPress, count, radio, icon }: { label: string; selected?: boolean; onPress?: () => void; count?: number; radio?: boolean; icon?: ReactNode }) {
  const { c } = useTheme()
  return (
    <Press onPress={onPress} scale={0.94} accessibilityState={{ selected: !!selected }} accessibilityLabel={label} style={{ height: 40, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: selected ? c.ink : c['surface-2'], borderWidth: selected ? 0 : 1, borderColor: c.line, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {icon}
      {selected && !radio && !icon && <Check size={16} color={c.canvas} />}
      <T v="bodySM" color={selected ? c.canvas : c.ink}>
        {label}
      </T>
      {count !== undefined && (
        <T v="caption" tabular color={selected ? c.canvas : c['ink-muted']}>
          {count}
        </T>
      )}
    </Press>
  )
}

export function Stepper({ value, onChange, min = 0, max = 99, label, size = 'md' }: { value: number; onChange: (v: number) => void; min?: number; max?: number; label: string; size?: 'md' | 'lg' }) {
  const { c } = useTheme()
  const h = size === 'lg' ? touch.staff : touch.admin
  const nudge = useSharedValue(0)
  const shake = useAnimatedStyle(() => ({ transform: [{ translateX: nudge.value }] }))
  const bump = () => {
    nudge.set(withTiming(4, { duration: duration.tap / 2, easing: Easing.bezier(...ease.out) }, () => {
      nudge.set(withSpring(0, crisp))
    }))
  }
  const set = (v: number) => (v < min || v > max ? bump() : onChange(v))
  return (
    <Animated.View accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ now: value, min, max }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => set(value + (e.nativeEvent.actionName === 'increment' ? 1 : -1))} style={[{ flexDirection: 'row', alignItems: 'center', height: h, borderRadius: radius.pill, backgroundColor: c['surface-2'], borderWidth: 1, borderColor: c.line, padding: 4, gap: 4, alignSelf: 'flex-start' }, shake]}>
      <Press onPress={() => set(value - 1)} accessibilityLabel={`One fewer, ${label}`} style={{ width: h - 8, height: h - 8, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface }}>
        <Minus size={18} color={value <= min ? c['ink-faint'] : c.ink} />
      </Press>
      <T v="numeric" tabular align="center" style={{ minWidth: 36 }}>
        {value}
      </T>
      <Press onPress={() => set(value + 1)} accessibilityLabel={`One more, ${label}`} style={{ width: h - 8, height: h - 8, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface }}>
        <Plus size={18} color={value >= max ? c['ink-faint'] : c.ink} />
      </Press>
    </Animated.View>
  )
}

export function IconButton({ icon, label, onPress, badge, size = touch.admin, tone }: { icon: (p: { color: string; size: number }) => ReactNode; label: string; onPress?: () => void; badge?: number; size?: number; tone?: string }) {
  const { c } = useTheme()
  return (
    <Press onPress={onPress} accessibilityLabel={badge ? `${label}, ${badge} new` : label} hitSlop={4} style={{ width: size, height: size, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: c['surface-2'], borderWidth: 1, borderColor: c.line }}>
      {icon({ color: tone ?? c.ink, size: 20 })}
      {!!badge && (
        <View style={{ position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
          <T v="caption" tabular color={c['on-accent']} style={{ fontSize: fs.xs, lineHeight: 14 }}>
            {badge > 99 ? '99+' : badge}
          </T>
        </View>
      )}
    </Press>
  )
}

export const tone = (c: Record<string, string | number>, token: string) => (c[token] as string) ?? (c['ink-muted'] as string)
export { mix }
