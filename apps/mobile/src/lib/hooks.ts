import { useEffect, useState } from 'react'
import { useWindowDimensions } from 'react-native'
import * as Haptics from 'expo-haptics'
import { layout } from '@resto/tokens'

export function useTick(ms = 30_000) {
  const [, set] = useState(0)
  useEffect(() => {
    const t = setInterval(() => set((x) => x + 1), ms)
    return () => clearInterval(t)
  }, [ms])
}

export const haptic = {
  commit: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}),
  light: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
  success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  warn: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}),
}

export function useLayout() {
  const { width, height } = useWindowDimensions()
  return {
    width,
    height,
    tablet: Math.min(width, height) >= layout.tabletFrom,
    landscape: width > height,
    narrow: width < layout.narrowUnder,
    gutter: width >= layout.wideFrom ? layout.gutterWide : layout.gutter,
    cardPadding: width >= layout.tabletFrom ? layout.cardPaddingTablet : layout.cardPadding,
  }
}

export const ageMmSs = (iso: string) => {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
export function mix(a: string, b: string, p: number) {
  const x = hex(a)
  const y = hex(b)
  return '#' + x.map((v, i) => Math.round(v * p + y[i]! * (1 - p)).toString(16).padStart(2, '0')).join('')
}
export const alpha = (h: string, a: number) => h.slice(0, 7) + Math.round(a * 255).toString(16).padStart(2, '0')
