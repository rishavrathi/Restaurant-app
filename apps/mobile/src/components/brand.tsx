import { useEffect } from 'react'
import { Text, View, useWindowDimensions } from 'react-native'
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import Svg, { G, Path } from 'react-native-svg'
import { scheduleOnRN } from 'react-native-worklets'
import { fonts, themes } from '@resto/tokens'

const PIECE = 'M20 20H26A7 7 0 1 1 38 20H44A8 8 0 0 1 52 28V34A6 6 0 1 0 52 46V52A8 8 0 0 1 44 60H20A8 8 0 0 1 12 52V28A8 8 0 0 1 20 20Z'
const CUP = 'M21 36H39L37.4 49.4A3 3 0 0 1 34.4 52H25.6A3 3 0 0 1 22.6 49.4Z'
const HANDLE = 'M39 39.5A3.6 3.6 0 0 1 39 46.5'
const STEAM = ['M27 31C25 29 29 27.5 27 25', 'M33 31C31 29 35 27.5 33 25']
const BRAND = '#ff8a3d'
const INK = themes.evening.canvas

const APath = Animated.createAnimatedComponent(Path)

export function Logo({ size = 40, color = BRAND, ink = INK }: { size?: number; color?: string; ink?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityRole="image" accessibilityLabel="Puzzles">
      <Path d={PIECE} fill={color} />
      <G fill="none" stroke={ink} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
        <Path d={CUP} />
        <Path d={HANDLE} />
        {STEAM.map((d) => <Path key={d} d={d} />)}
      </G>
    </Svg>
  )
}

function Steam({ d, delay }: { d: string; delay: number }) {
  const t = useSharedValue(1)
  useEffect(() => {
    t.set(withDelay(delay, withTiming(0, { duration: 360, easing: Easing.bezier(0.23, 1, 0.32, 1) })))
  }, [t, delay])
  const props = useAnimatedProps(() => ({ strokeDashoffset: t.value * 12 }))
  return <APath d={d} strokeDasharray={12} animatedProps={props} />
}

function Ripple({ delay, size }: { delay: number; size: number }) {
  const t = useSharedValue(0)
  useEffect(() => {
    t.set(withDelay(delay, withTiming(1, { duration: 1100, easing: Easing.bezier(0.23, 1, 0.32, 1) })))
  }, [t, delay])
  const a = useAnimatedStyle(() => ({ opacity: (1 - t.value) * 0.5, transform: [{ scale: 0.5 + t.value * 1.4 }] }))
  return <Animated.View style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: 1.5, borderColor: BRAND }, a]} />
}

function Letter({ ch, i }: { ch: string; i: number }) {
  const t = useSharedValue(0)
  useEffect(() => {
    t.set(withDelay(560 + i * 34, withTiming(1, { duration: 420, easing: Easing.bezier(0.23, 1, 0.32, 1) })))
  }, [t, i])
  const a = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ translateY: (1 - t.value) * 22 }, { rotate: `${(1 - t.value) * 8}deg` }] }))
  return <Animated.Text style={[{ fontFamily: fonts.serif, fontSize: 44, color: themes.evening.ink, letterSpacing: -0.6 }, a]}>{ch}</Animated.Text>
}

export function Splash({ onDone }: { onDone: () => void }) {
  const { width } = useWindowDimensions()
  const reduced = useReducedMotion()
  const size = (width * 640) / 1024
  const lift = useSharedValue(0)
  const out = useSharedValue(0)

  useEffect(() => {
    const ease = Easing.bezier(0.23, 1, 0.32, 1)
    if (reduced) {
      out.set(withDelay(300, withTiming(1, { duration: 200 }, (f) => f && scheduleOnRN(onDone))))
      return
    }
    lift.set(withDelay(420, withTiming(1, { duration: 520, easing: Easing.bezier(0.77, 0, 0.175, 1) })))
    out.set(withDelay(1560, withTiming(1, { duration: 380, easing: ease }, (f) => f && scheduleOnRN(onDone))))
  }, [reduced, out, lift, onDone])

  const wrap = useAnimatedStyle(() => ({ opacity: 1 - out.value }))
  const stage = useAnimatedStyle(() => ({ transform: [{ scale: 1 + out.value * 0.08 }] }))
  const mark = useAnimatedStyle(() => ({ transform: [{ translateY: -lift.value * size * 0.22 }, { scale: 1 - lift.value * 0.5 }] }))

  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', inset: 0, backgroundColor: INK, alignItems: 'center', justifyContent: 'center' }, wrap]}>
      <Animated.View style={[{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }, stage]}>
        {reduced ? null : (
          <View style={{ position: 'absolute', alignItems: 'center', justifyContent: 'center', transform: [{ translateY: -size * 0.22 }] }}>
            <Ripple delay={700} size={size * 0.6} />
            <Ripple delay={860} size={size * 0.6} />
          </View>
        )}
        <Animated.View style={mark}>
          <Svg width={size} height={size} viewBox="0 0 64 64">
            <Path d={PIECE} fill={BRAND} />
            <G fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
              <Path d={CUP} />
              <Path d={HANDLE} />
              {STEAM.map((d, i) => (reduced ? <Path key={d} d={d} /> : <Steam key={d} d={d} delay={60 + i * 70} />))}
            </G>
          </Svg>
        </Animated.View>
        <View style={{ position: 'absolute', top: '50%', marginTop: size * 0.12, alignItems: 'center' }}>
          <View style={{ flexDirection: 'row' }}>{reduced ? <Text style={{ fontFamily: fonts.serif, fontSize: 44, color: themes.evening.ink, letterSpacing: -0.6 }}>Puzzles</Text> : 'Puzzles'.split('').map((ch, i) => <Letter key={i} ch={ch} i={i} />)}</View>
        </View>
      </Animated.View>
    </Animated.View>
  )
}
