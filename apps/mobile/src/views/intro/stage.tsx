import { useEffect, type ReactNode } from 'react'
import { View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated'
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg'

export const easeOut = Easing.bezier(0.23, 1, 0.32, 1)
export const easeIo = Easing.bezier(0.77, 0, 0.175, 1)

export function Glow({ color, x = 0.5, y = 0.32, scale = 1, opacity = 0.32, drift = true, style }: { color: string; x?: number; y?: number; scale?: number; opacity?: number; drift?: boolean; style?: StyleProp<ViewStyle> }) {
  const { width, height } = useWindowDimensions()
  const reduced = useReducedMotion()
  const t = useSharedValue(0)
  useEffect(() => {
    if (drift && !reduced) t.set(withRepeat(withTiming(1, { duration: 9000, easing: easeIo }), -1, true))
  }, [drift, reduced, t])
  const r = Math.max(width, height) * 0.6 * scale
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(t.value, [0, 1], [-r * 0.12, r * 0.12]) }, { translateY: interpolate(t.value, [0, 1], [r * 0.06, -r * 0.08]) }, { scale: interpolate(t.value, [0, 0.5, 1], [1, 1.08, 1]) }] }))
  const id = `g${color.replace(/[^0-9a-z]/gi, '')}`
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: width * x - r, top: height * y - r, width: r * 2, height: r * 2, opacity }, a, style]}>
      <Svg width={r * 2} height={r * 2}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={1} />
            <Stop offset="0.45" stopColor={color} stopOpacity={0.45} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={r} cy={r} r={r} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  )
}

export function Float({ children, amp = 8, turn = 4, period = 4200, delay = 0, style }: { children: ReactNode; amp?: number; turn?: number; period?: number; delay?: number; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion()
  const t = useSharedValue(0)
  useEffect(() => {
    if (!reduced) t.set(withDelay(delay, withRepeat(withTiming(1, { duration: period, easing: easeIo }), -1, true)))
  }, [reduced, t, period, delay])
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(t.value, [0, 1], [-amp, amp]) }, { rotate: `${interpolate(t.value, [0, 1], [-turn, turn])}deg` }] }))
  return <Animated.View style={[a, style]}>{children}</Animated.View>
}

export function useEnter(delay = 0) {
  const reduced = useReducedMotion()
  const t = useSharedValue(reduced ? 1 : 0)
  useEffect(() => {
    if (!reduced) t.set(withDelay(delay, withTiming(1, { duration: 560, easing: easeOut })))
  }, [reduced, t, delay])
  return useAnimatedStyle(() => ({ opacity: t.value, transform: [{ translateY: interpolate(t.value, [0, 1], [24, 0]) }] }))
}

export function useShake() {
  const x = useSharedValue(0)
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }))
  const shake = () => {
    x.set(withSequence(withTiming(-10, { duration: 50 }), withTiming(9, { duration: 60 }), withTiming(-7, { duration: 60 }), withTiming(5, { duration: 60 }), withTiming(-3, { duration: 50 }), withTiming(0, { duration: 50 })))
  }
  return [style, shake] as const
}
