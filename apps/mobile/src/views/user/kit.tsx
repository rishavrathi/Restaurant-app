import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Pressable, TextInput, View, type LayoutChangeEvent, type TextInputProps } from 'react-native'
import Animated, { Easing, Extrapolation, FadeIn, FadeOut, interpolate, useAnimatedProps, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated'
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler'
import { scheduleOnRN } from 'react-native-worklets'
import Svg, { Circle, Defs, G, Line, Path, RadialGradient, Stop } from 'react-native-svg'
import { Check, Flame } from '@/components/icons'
import { fonts, radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Food, Press, T } from '@/components'
import { haptic, mix, useLayout } from '@/lib/hooks'

function Slot({ i, size, offset, horizontal, children }: { i: number; size: number; offset: SharedValue<number>; horizontal?: boolean; children: ReactNode }) {
  const a = useAnimatedStyle(() => {
    const d = Math.abs(offset.value / size - i)
    return {
      opacity: interpolate(d, [0, 1, 2.5], [1, 0.45, 0.12], Extrapolation.CLAMP),
      transform: [{ perspective: 600 }, { scale: interpolate(d, [0, 1, 2], [1, 0.78, 0.62], Extrapolation.CLAMP) }, horizontal ? { translateY: interpolate(d, [0, 2], [0, 10], Extrapolation.CLAMP) } : { rotateX: `${interpolate(offset.value / size - i, [-2, 0, 2], [50, 0, -50], Extrapolation.CLAMP)}deg` }],
    }
  })
  return <Animated.View style={[{ width: horizontal ? size : undefined, height: horizontal ? undefined : size, alignItems: 'center', justifyContent: 'center' }, a]}>{children}</Animated.View>
}

export function Wheel<V>({ values, value, onChange, label, horizontal, size = 56, rows = 5, render }: { values: V[]; value: V; onChange: (v: V) => void; label: string; horizontal?: boolean; size?: number; rows?: number; render: (v: V, active: boolean) => ReactNode }) {
  const { c } = useTheme()
  const [box, setBox] = useState(0)
  const start = Math.max(0, values.indexOf(value))
  const offset = useSharedValue(start * size)
  const last = useSharedValue(start)
  const ref = useRef<Animated.ScrollView>(null)
  const pick = (i: number) => {
    haptic.select()
    onChange(values[i]!)
  }
  const onScroll = useAnimatedScrollHandler((e) => {
    offset.value = horizontal ? e.contentOffset.x : e.contentOffset.y
    const i = Math.min(values.length - 1, Math.max(0, Math.round(offset.value / size)))
    if (i !== last.value) {
      last.value = i
      scheduleOnRN(pick, i)
    }
  })
  const span = horizontal ? box : size * rows
  const pad = Math.max(0, (span - size) / 2)
  const step = (d: number) => {
    const i = Math.min(values.length - 1, Math.max(0, start + d))
    ref.current?.scrollTo(horizontal ? { x: i * size } : { y: i * size })
  }
  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setBox(e.nativeEvent.layout.width)}
      style={{ height: horizontal ? undefined : span, alignSelf: 'stretch' }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: String(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
    >
      <View pointerEvents="none" style={horizontal ? { position: 'absolute', top: 0, bottom: 0, left: pad, width: size, borderRadius: radius.md, backgroundColor: c['surface-2'] } : { position: 'absolute', left: 0, right: 0, top: pad, height: size, borderRadius: radius.sm, backgroundColor: c['surface-2'] }} />
      {(!horizontal || box > 0) && (
        <Animated.ScrollView
          ref={ref}
          horizontal={horizontal}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          snapToInterval={size}
          decelerationRate="fast"
          scrollEventThrottle={16}
          onScroll={onScroll}
          contentOffset={horizontal ? { x: start * size, y: 0 } : { x: 0, y: start * size }}
          contentContainerStyle={horizontal ? { paddingHorizontal: pad } : { paddingVertical: pad }}
        >
          {values.map((v, i) => (
            <Slot key={i} i={i} size={size} offset={offset} horizontal={horizontal}>
              {render(v, v === value)}
            </Slot>
          ))}
        </Animated.ScrollView>
      )}
    </View>
  )
}

const ACircle = Animated.createAnimatedComponent(Circle)

const arcPt = (cx: number, cy: number, r: number, deg: number) => [cx + r * Math.sin((deg * Math.PI) / 180), cy - r * Math.cos((deg * Math.PI) / 180)] as const
const arcPath = (cx: number, cy: number, r: number, from: number, to: number) => {
  const [x0, y0] = arcPt(cx, cy, r, from)
  const [x1, y1] = arcPt(cx, cy, r, to)
  return `M ${x0} ${y0} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x1} ${y1}`
}
const angleAt = (x: number, y: number, cx: number, cy: number) => (Math.atan2(x - cx, cy - y) * 180) / Math.PI

export function Dial({ value, min, max, onChange, label, unit }: { value: number; min: number; max: number; onChange: (v: number) => void; label: string; unit: string }) {
  const { c } = useTheme()
  const W = 300
  const H = 208
  const R = 118
  const cx = W / 2
  const cy = 150
  const SW = 110
  const deg = -SW + ((value - min) / (max - min)) * SW * 2
  const cur = useRef(value)
  useEffect(() => {
    cur.current = value
  }, [value])
  const move = (x: number, y: number) => {
    const d = angleAt(x, y, cx, cy)
    if (Math.abs(d) > SW + 30) return
    const v = Math.round(min + ((Math.min(SW, Math.max(-SW, d)) + SW) / (SW * 2)) * (max - min))
    if (v !== cur.current) {
      cur.current = v
      haptic.select()
      onChange(v)
    }
  }
  const pan = usePanGesture({
    minDistance: 0,
    onUpdate: (e) => {
      'worklet'
      scheduleOnRN(move, e.x, e.y)
    },
  })
  const [kx, ky] = arcPt(cx, cy, R, deg)
  return (
    <GestureDetector gesture={pan}>
      <View
        style={{ width: W, height: H }}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now: value, text: `${value} ${unit}` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onChange(Math.min(max, Math.max(min, value + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}
      >
        <Svg width={W} height={H} style={{ position: 'absolute' }}>
          {Array.from({ length: 45 }, (_, i) => {
            const a = -SW + (i * SW * 2) / 44
            const [x1, y1] = arcPt(cx, cy, R + 20, a)
            const [x2, y2] = arcPt(cx, cy, R + (i % 4 ? 25 : 30), a)
            return <Line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={a <= deg ? c.accent : c['line-strong']} strokeWidth={2} strokeLinecap="round" />
          })}
          <Path d={arcPath(cx, cy, R, -SW, SW)} stroke={c['surface-3']} strokeWidth={16} strokeLinecap="round" fill="none" />
          {deg > -SW ? <Path d={arcPath(cx, cy, R, -SW, deg)} stroke={c.accent} strokeWidth={16} strokeLinecap="round" fill="none" /> : null}
          <Circle cx={kx} cy={ky} r={15} fill={c.surface} stroke={c.accent} strokeWidth={5} />
        </Svg>
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: cy - 72, alignItems: 'center' }}>
          <T v="displayL" tabular>{value}</T>
          <T v="body" c="ink-muted">{unit}</T>
        </View>
      </View>
    </GestureDetector>
  )
}

export function Heat({ value, onChange, levels, label }: { value: number; onChange: (v: number) => void; levels: { title: string; sub: string }[]; label: string }) {
  const { c } = useTheme()
  const W = 300
  const H = 190
  const R = 112
  const cx = W / 2
  const cy = 150
  const SW = 100
  const n = levels.length
  const span = (SW * 2) / n
  const tone = [c['ink-faint'], c.accent, mix(c.danger, c.accent, 0.55), c.danger][value] ?? c.danger
  const pick = (i: number) => {
    if (i === value || i < 0 || i >= n) return
    haptic.select()
    onChange(i)
  }
  const tap = (x: number, y: number) => {
    const d = angleAt(x, y, cx, cy)
    if (Math.abs(d) <= SW) pick(Math.min(n - 1, Math.floor((d + SW) / span)))
  }
  const lv = levels[value]
  return (
    <View style={{ alignSelf: 'stretch', alignItems: 'center', gap: 20 }}>
      <Pressable
        onPress={(e) => tap(e.nativeEvent.locationX, e.nativeEvent.locationY)}
        style={{ width: W, height: H }}
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: lv?.title }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => pick(value + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
      >
        <Animated.View key={`glow-${value}`} entering={FadeIn.duration(240)} exiting={FadeOut.duration(240)} pointerEvents="none" style={{ position: 'absolute', left: cx - 130, top: cy - 150, width: 260, height: 260 }}>
          <Svg width={260} height={260}>
            <Defs>
              <RadialGradient id={`heat-${value}`} cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor={tone} stopOpacity={0.3} />
                <Stop offset="1" stopColor={tone} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={130} cy={130} r={130} fill={`url(#heat-${value})`} />
          </Svg>
        </Animated.View>
        <Svg width={W} height={H} style={{ position: 'absolute' }} pointerEvents="none">
          {levels.map((_, i) => <Path key={i} d={arcPath(cx, cy, R, -SW + i * span + 2, -SW + (i + 1) * span - 2)} stroke={i <= value ? tone : c['surface-3']} strokeWidth={28} fill="none" />)}
        </Svg>
        <Animated.View key={value} entering={FadeIn.duration(200)} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: cy - 96, alignItems: 'center', gap: 4 }}>
          <View style={{ flexDirection: 'row', gap: 2, height: 24 }}>
            {value === 0 ? <Flame size={22} color={tone} strokeWidth={1.8} /> : Array.from({ length: value }, (_, i) => <Flame key={i} size={22} color={tone} fill={tone} strokeWidth={1.8} />)}
          </View>
          <T v="displayM" align="center">{lv?.title}</T>
          <T v="bodyS" c="ink-muted" align="center">{lv?.sub}</T>
        </Animated.View>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 8, alignSelf: 'stretch' }}>
        {levels.map((l, i) => {
          const on = i === value
          return (
            <Press key={l.title} onPress={() => pick(i)} scale={0.96} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={l.title} style={{ flex: 1, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? mix(tone, c.surface, 0.14) : c['surface-2'], borderWidth: 1, borderColor: on ? tone : 'transparent' }}>
              <T v="bodySM" color={on ? c.ink : c['ink-muted']} numberOfLines={1}>{l.title}</T>
            </Press>
          )
        })}
      </View>
    </View>
  )
}

export function Ring({ value, size = 168, stroke = 14, children }: { value: number; size?: number; stroke?: number; children?: ReactNode }) {
  const { c } = useTheme()
  const R = (size - stroke) / 2
  const C = 2 * Math.PI * R
  const t = useSharedValue(0)
  const reduced = useReducedMotion()
  useEffect(() => {
    t.value = reduced ? Math.min(1, value) : withTiming(Math.min(1, value), { duration: 700, easing: Easing.bezier(0.23, 1, 0.32, 1) })
  }, [value, t, reduced])
  const arc = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - t.value) }))
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={R} stroke={c['surface-3']} strokeWidth={stroke} fill="none" />
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <ACircle cx={size / 2} cy={size / 2} r={R} stroke={c.accent} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={C} animatedProps={arc} />
        </G>
      </Svg>
      {children}
    </View>
  )
}

function CardSlot({ i, w, offset, children }: { i: number; w: number; offset: SharedValue<number>; children: ReactNode }) {
  const a = useAnimatedStyle(() => {
    const d = offset.value / w - i
    return {
      opacity: interpolate(Math.abs(d), [0, 1], [1, 0.4], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(Math.abs(d), [0, 1], [1, 0.86], Extrapolation.CLAMP) }, { rotate: `${interpolate(d, [-1, 0, 1], [3, 0, -3], Extrapolation.CLAMP)}deg` }],
    }
  })
  return <Animated.View style={[{ width: w, alignItems: 'center' }, a]}>{children}</Animated.View>
}

export function Carousel<V>({ items, index, onIndex, render, label, card = 0.62 }: { items: V[]; index: number; onIndex: (i: number) => void; render: (v: V, i: number, active: boolean) => ReactNode; label: string; card?: number }) {
  const { width } = useLayout()
  const { gutter } = useLayout()
  const w = Math.round(width * card)
  const offset = useSharedValue(index * w)
  const last = useSharedValue(index)
  const here = useRef(index)
  const ref = useRef<Animated.ScrollView>(null)
  const settle = (i: number) => {
    here.current = i
    haptic.select()
    onIndex(i)
  }
  useEffect(() => {
    if (index !== here.current) {
      here.current = index
      ref.current?.scrollTo({ x: index * w })
    }
  }, [index, w])
  const onScroll = useAnimatedScrollHandler((e) => {
    offset.value = e.contentOffset.x
    const i = Math.min(items.length - 1, Math.max(0, Math.round(e.contentOffset.x / w)))
    if (i !== last.value) {
      last.value = i
      scheduleOnRN(settle, i)
    }
  })
  return (
    <View
      style={{ marginHorizontal: -gutter }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const i = Math.min(items.length - 1, Math.max(0, index + (e.nativeEvent.actionName === 'increment' ? 1 : -1)))
        ref.current?.scrollTo({ x: i * w })
      }}
    >
      <Animated.ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={w}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={onScroll}
        contentOffset={{ x: index * w, y: 0 }}
        contentContainerStyle={{ paddingHorizontal: (width - w) / 2, paddingVertical: 12 }}
      >
        {items.map((v, i) => (
          <CardSlot key={i} i={i} w={w} offset={offset}>
            {render(v, i, i === index)}
          </CardSlot>
        ))}
      </Animated.ScrollView>
    </View>
  )
}

export function ChoiceCard({ art, name, icon, title, sub, picked, active, onPress }: { art?: string; name?: string; icon?: ReactNode; title: string; sub?: string; picked?: boolean; active?: boolean; onPress?: () => void }) {
  const { c } = useTheme()
  const pop = useSharedValue(picked ? 1 : 0)
  useEffect(() => {
    pop.value = withTiming(picked ? 1 : 0, { duration: picked ? 220 : 140, easing: Easing.bezier(0.23, 1, 0.32, 1) })
  }, [picked, pop])
  const badge = useAnimatedStyle(() => ({ opacity: pop.value }))
  return (
    <Press onPress={onPress} scale={0.97} accessibilityLabel={title} accessibilityState={{ selected: !!picked }} style={{ width: '100%', minHeight: 268, borderRadius: radius.lg, backgroundColor: active ? c['surface-2'] : c.surface, borderWidth: 2, borderColor: picked ? c.accent : 'transparent', paddingVertical: 24, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', gap: 14 }}>
      {art || name ? <Food art={art} name={name} size={180} /> : icon}
      <View style={{ alignItems: 'center', gap: 4 }}>
        <T v="title" align="center">{title}</T>
        {sub ? <T v="bodyS" c="ink-muted" align="center">{sub}</T> : null}
      </View>
      <Animated.View style={[{ position: 'absolute', top: 14, right: 14, width: 30, height: 30, borderRadius: 15, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }, badge]}>
        <Check size={18} color={c['on-accent']} strokeWidth={3} />
      </Animated.View>
    </Press>
  )
}

export function Bubbles<V extends string>({ items, value, onChange, label }: { items: { value: V; label: string }[]; value: V[]; onChange: (v: V[]) => void; label: string }) {
  return (
    <View accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
      {items.map((it) => <Bubble key={it.value} label={it.label} on={value.includes(it.value)} onPress={() => onChange(value.includes(it.value) ? value.filter((x) => x !== it.value) : [...value, it.value])} />)}
    </View>
  )
}

function Bubble({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const { c } = useTheme()
  return (
    <Press
      onPress={() => {
        haptic.light()
        onPress()
      }}
      scale={0.96}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      style={{ width: 100, height: 100, borderRadius: 50, alignItems: 'center', justifyContent: 'center', padding: 10, backgroundColor: on ? c.ink : c.surface, borderWidth: 1, borderColor: on ? c.ink : c.line }}
    >
      <T v="bodySM" align="center" color={on ? c.canvas : c.ink}>{label}</T>
    </Press>
  )
}

export function BigText({ prefix, ...p }: TextInputProps & { prefix?: string }) {
  const { c } = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', borderBottomWidth: 2, borderBottomColor: p.value ? c.accent : c.line, paddingBottom: 8 }}>
      {prefix ? <T v="headline" c="ink-muted">{prefix}</T> : null}
      <TextInput placeholderTextColor={c['ink-faint']} selectionColor={c.accent} {...p} style={{ flexShrink: 1, minWidth: 120, textAlign: 'center', fontFamily: fonts.serif, fontSize: 40, lineHeight: 48, color: c.ink, paddingVertical: 4 }} />
    </View>
  )
}

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const monthDayLabel = (md?: string) => (md ? `${Number(md.slice(3))} ${MONTHS[Number(md.slice(0, 2)) - 1]}` : '')
