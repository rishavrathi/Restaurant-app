import { useEffect, useRef, useState, type ReactNode } from 'react'
import { TextInput, View, type LayoutChangeEvent, type TextInputProps } from 'react-native'
import Animated, { Easing, Extrapolation, FadeIn, FadeInDown, ZoomIn, interpolate, withDelay, withRepeat, withSequence, withSpring, useAnimatedProps, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated'
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler'
import { scheduleOnRN } from 'react-native-worklets'
import Svg, { Circle, Defs, G, Line, Path, RadialGradient, Stop } from 'react-native-svg'
import { Check, Flame, Leaf } from '@/components/icons'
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

function Flicker({ i, size, color, reduced }: { i: number; size: number; color: string; reduced: boolean }) {
  const t = useSharedValue(0)
  useEffect(() => {
    if (reduced) return
    t.value = withDelay(i * 130, withRepeat(withSequence(withTiming(1, { duration: 260 + i * 40, easing: Easing.inOut(Easing.quad) }), withTiming(-1, { duration: 300 + i * 30, easing: Easing.inOut(Easing.quad) })), -1, true))
  }, [t, i, reduced])
  const a = useAnimatedStyle(() => ({ transformOrigin: 'bottom', transform: [{ scaleY: 1 + t.value * 0.08 }, { scaleX: 1 - t.value * 0.04 }, { rotate: `${t.value * 4}deg` }] }))
  return (
    <Animated.View entering={reduced ? undefined : ZoomIn.duration(260)} style={a}>
      <Flame size={size} color={color} fill={color} strokeWidth={1.4} />
    </Animated.View>
  )
}

export function Heat({ value, onChange, levels, label }: { value: number; onChange: (v: number) => void; levels: { title: string; sub: string }[]; label: string }) {
  const { c } = useTheme()
  const reduced = useReducedMotion()
  const n = levels.length
  const tones = [c['pop-mint'], c['pop-butter'], mix(c.danger, c['pop-butter'], 0.55), c.danger]
  const tone = tones[value] ?? c.danger
  const [w, setW] = useState(0)
  const R = 16
  const gap = Math.max(1, (w - R * 2) / (n - 1))
  const x = useSharedValue(R + value * gap)
  const glow = useSharedValue(0)
  useEffect(() => {
    x.value = reduced ? R + value * gap : withSpring(R + value * gap, { damping: 18, stiffness: 260 })
  }, [value, gap, x, reduced])
  useEffect(() => {
    if (reduced || value === 0) return
    glow.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true)
  }, [glow, value, reduced])
  const pick = (i: number) => {
    const k = Math.min(n - 1, Math.max(0, i))
    if (k === value) return
    haptic.select()
    onChange(k)
  }
  const pan = usePanGesture({
    minDistance: 0,
    onUpdate: (e) => {
      'worklet'
      scheduleOnRN(pick, Math.round((e.x - R) / gap))
    },
  })
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value - R }] }))
  const fill = useAnimatedStyle(() => ({ width: x.value }))
  const halo = useAnimatedStyle(() => ({ opacity: 0.35 + glow.value * 0.3, transform: [{ scale: 0.9 + glow.value * 0.12 }] }))
  const lv = levels[value]
  const sizes = [56, 72, 56]
  return (
    <View style={{ alignSelf: 'stretch', alignItems: 'center', gap: 28 }}>
      <View style={{ height: 150, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-end' }}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', bottom: -40, width: 240, height: 240 }, halo]}>
          <Svg width={240} height={240}>
            <Defs>
              <RadialGradient id="heat" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor={tone} stopOpacity={0.45} />
                <Stop offset="1" stopColor={tone} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={120} cy={120} r={120} fill="url(#heat)" />
          </Svg>
        </Animated.View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          {value === 0 ? (
            <Animated.View key="leaf" entering={reduced ? undefined : ZoomIn.duration(260)}>
              <Leaf size={72} color={tone} fill={mix(tone, c.canvas, 0.35)} strokeWidth={1.4} />
            </Animated.View>
          ) : (
            Array.from({ length: value }, (_, i) => <Flicker key={i} i={i} size={value === 1 ? 88 : sizes[value === 2 ? i * 2 : i]! + 8} color={mix(tone, c['pop-butter'], 1 - i * 0.12)} reduced={!!reduced} />)
          )}
        </View>
      </View>
      <Animated.View key={value} entering={reduced ? undefined : FadeIn.duration(200)} style={{ alignItems: 'center', gap: 4 }}>
        <T v="displayM" align="center">{lv?.title}</T>
        <T v="body" c="ink-muted" align="center">{lv?.sub}</T>
      </Animated.View>
      <View style={{ alignSelf: 'stretch', gap: 10 }}>
        <GestureDetector gesture={pan}>
          <View
            onLayout={(e) => setW(e.nativeEvent.layout.width)}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={label}
            accessibilityValue={{ text: lv?.title }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(e) => pick(value + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
            style={{ height: 44, justifyContent: 'center' }}
          >
            <View style={{ height: 8, borderRadius: 4, backgroundColor: c['surface-3'], overflow: 'hidden' }}>
              <Animated.View style={[{ height: 8, borderRadius: 4, backgroundColor: tone }, fill]} />
            </View>
            {w > 0 && levels.map((_, i) => <View key={i} pointerEvents="none" style={{ position: 'absolute', left: R + i * gap - 3, width: 6, height: 6, borderRadius: 3, backgroundColor: i <= value ? c['on-accent'] : c['line-strong'] }} />)}
            {w > 0 && <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, width: R * 2, height: R * 2, borderRadius: R, backgroundColor: '#ffffff', borderWidth: 3, borderColor: tone, boxShadow: '0 2px 6px -2px #00000040' }, thumb]} />}
          </View>
        </GestureDetector>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {levels.map((l, i) => (
            <Press key={l.title} onPress={() => pick(i)} hitSlop={8} accessibilityRole="radio" accessibilityState={{ selected: i === value }} accessibilityLabel={l.title} style={{ minWidth: 56, alignItems: i === 0 ? 'flex-start' : i === n - 1 ? 'flex-end' : 'center' }}>
              <T v="caption" color={i === value ? c.ink : c['ink-muted']} numberOfLines={1}>{l.title}</T>
            </Press>
          ))}
        </View>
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

export function ChoiceCard({ art, name, icon, title, sub, picked, onPress }: { art?: string; name?: string; icon?: ReactNode; title: string; sub?: string; picked?: boolean; active?: boolean; onPress?: () => void }) {
  const { c } = useTheme()
  const pop = useSharedValue(picked ? 1 : 0)
  useEffect(() => {
    pop.value = withTiming(picked ? 1 : 0, { duration: picked ? 220 : 140, easing: Easing.bezier(0.23, 1, 0.32, 1) })
  }, [picked, pop])
  const badge = useAnimatedStyle(() => ({ opacity: pop.value, transform: [{ scale: 0.6 + pop.value * 0.4 }] }))
  const halo = useAnimatedStyle(() => ({ opacity: pop.value }))
  return (
    <Press onPress={onPress} scale={0.96} accessibilityLabel={title} accessibilityState={{ selected: !!picked }} style={{ width: '100%', paddingVertical: 12, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
      <View style={{ alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: 210, height: 210, borderRadius: 105, backgroundColor: c['accent-soft'] }, halo]} />
        {art || name ? <Food art={art} name={name} size={200} /> : icon}
        <Animated.View style={[{ position: 'absolute', top: 4, right: 4, width: 32, height: 32, borderRadius: 16, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }, badge]}>
          <Check size={18} color={c['on-accent']} strokeWidth={3} />
        </Animated.View>
      </View>
      <View style={{ alignItems: 'center', gap: 4 }}>
        <T v="title" align="center" color={picked ? c['accent-ink'] : c.ink}>{title}</T>
        {sub ? <T v="bodyS" c="ink-muted" align="center">{sub}</T> : null}
      </View>
    </Press>
  )
}

export function Quad<V>({ items, render, label }: { items: V[]; render: (v: V, i: number) => ReactNode; label: string }) {
  return (
    <View accessibilityLabel={label} style={{ alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', rowGap: 24 }}>
      {items.map((v, i) => (
        <Animated.View key={i} entering={FadeInDown.delay(i * 50).duration(260)} style={{ width: '50%', alignItems: 'center' }}>
          {render(v, i)}
        </Animated.View>
      ))}
    </View>
  )
}

export function QuadTile({ art, name, icon, title, picked, onPress }: { art?: string; name?: string; icon?: ReactNode; title: string; picked?: boolean; onPress: () => void }) {
  const { c } = useTheme()
  return (
    <Press onPress={onPress} scale={0.94} accessibilityRole="checkbox" accessibilityState={{ checked: !!picked }} accessibilityLabel={title} style={{ alignItems: 'center', gap: 10, width: 140 }}>
      <Animated.View style={{ width: 116, height: 116, borderRadius: 58, alignItems: 'center', justifyContent: 'center', backgroundColor: picked ? c['accent-soft'] : 'transparent', transitionProperty: 'backgroundColor', transitionDuration: 200 }}>
        {art || name ? <Food art={art} name={name} size={108} /> : icon}
        {picked ? (
          <Animated.View entering={ZoomIn.duration(200)} style={{ position: 'absolute', top: 2, right: 2, width: 28, height: 28, borderRadius: 14, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Check size={16} color={c['on-accent']} strokeWidth={3} />
          </Animated.View>
        ) : null}
      </Animated.View>
      <T v="bodySM" align="center" numberOfLines={2} color={picked ? c['accent-ink'] : c.ink}>{title}</T>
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
        onPress()
      }}
      scale={0.96}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      style={{ width: 100, height: 100, borderRadius: 50, alignItems: 'center', justifyContent: 'center', padding: 10, backgroundColor: on ? c['accent-soft'] : c['surface-2'], transitionProperty: 'backgroundColor', transitionDuration: 200 }}
    >
      <T v="bodySM" align="center" color={on ? c['accent-ink'] : c.ink}>{label}</T>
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
