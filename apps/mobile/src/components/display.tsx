import { Logo } from './brand'
import { memo, useEffect, useMemo, useState, type ReactNode, createElement } from 'react'
import { Image, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, Easing, cancelAnimation } from 'react-native-reanimated'
import { SvgXml } from 'react-native-svg'
import {
  ArrowDown, ArrowUp, Armchair, CalendarClock, Users, UtensilsCrossed, Soup, Receipt, Wallet, Sparkles, Inbox, CalendarCheck, DoorOpen, Ban, UserX, Hourglass, BellRing, CircleDot, Lock, Flag, MessageSquareWarning, MessageSquareReply, BadgeCheck, CircleX, CircleDashed, TriangleAlert, CircleCheck, Mail, ShieldOff, TimerOff, PenLine, Send, PackageCheck, ListChecks, CheckCheck, Flame, ChefHat, CirclePause, Info, CircleAlert, type LucideIcon,
} from '@/components/icons'
import { ART, initials, stateToken, stateWord, tagFor, type Art as ArtName, type DiningTable } from '@resto/core'
import { duration, ease, radius, space, type ColorToken, fonts, size as fs } from '@resto/tokens'
import { useTheme } from '@/theme'
import { T } from './text'
import { Press } from './controls'
import { alpha, mix, useLayout } from '@/lib/hooks'
import { FOOD } from '@/lib/food'

const ICONS: [string, LucideIcon][] = [
  ['free', Armchair], ['reserved', CalendarClock], ['held', CirclePause], ['seated', Users], ['ordered', UtensilsCrossed], ['served', Soup], ['bill', Receipt],
  ['part', CircleDashed], ['paid', Wallet], ['cleaning', Sparkles], ['requested', Inbox], ['confirmed', CalendarCheck], ['arrived', DoorOpen], ['opened', DoorOpen],
  ['cancelled', Ban], ['no-show', UserX], ['waiting', Hourglass], ['told', BellRing], ['open', CircleDot], ['closed', Lock], ['flagged', Flag],
  ['needs', MessageSquareWarning], ['answered', MessageSquareReply], ['approved', BadgeCheck], ['rejected', CircleX], ['overdue', TriangleAlert],
  ['active', CircleCheck], ['invited', Mail], ['revoked', ShieldOff], ['expired', TimerOff], ['draft', PenLine], ['sent', Send], ['received', PackageCheck],
  ['to check', ListChecks], ['cleared', CheckCheck], ['fire', Flame], ['cooking', ChefHat], ['ready', BellRing], ['voided', Ban],
]

export function statusIcon(label: string) {
  const t = label.trim().toLowerCase()
  return ICONS.find(([k]) => t.startsWith(k))?.[1] ?? (/\bdays?$/.test(t) ? Hourglass : undefined)
}

export function useTone() {
  const { c } = useTheme()
  return (token: string) => ((c as Record<string, unknown>)[token] as string | undefined) ?? c['ink-muted']
}

function Breathe({ color, on }: { color: string; on?: boolean }) {
  const reduced = useReducedMotion()
  const o = useSharedValue(1)
  useEffect(() => {
    if (on && !reduced) o.value = withRepeat(withTiming(0.35, { duration: duration.story, easing: Easing.bezier(...ease.io) }), -1, true)
    else {
      cancelAnimation(o)
      o.value = 1
    }
  }, [on, reduced, o])
  const a = useAnimatedStyle(() => ({ opacity: o.value }))
  return <Animated.View style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }, a]} />
}

export function Status({ token, color, live, children, size = 'md' }: { token?: ColorToken | string; color?: string; live?: boolean; children: string; size?: 'md' | 'sm' }) {
  const { c } = useTheme()
  const toneOf = useTone()
  const col = color ?? toneOf(token ?? 'ink-muted')
  const Icon = statusIcon(children)
  const fg = mix(col, c.ink, 0.7)
  return (
    <View accessible accessibilityLabel={children} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, height: size === 'sm' ? 24 : 26, paddingLeft: 9, paddingRight: 10, borderRadius: radius.xs, backgroundColor: alpha(col, 0.14), alignSelf: 'flex-start' }}>
      {Icon ? createElement(Icon, { size: 14, color: fg }) : <Breathe color={col} on={live} />}
      {Icon && live ? <Breathe color={col} on /> : null}
      <T v="caption" color={fg} style={{ fontFamily: fonts.medium, fontSize: fs.chip, lineHeight: 16 }} numberOfLines={1}>
        {children}
      </T>
    </View>
  )
}

export function TableStatus({ state, live }: { state: string; live?: boolean }) {
  return (
    <Status token={stateToken[state]} live={live ?? ['seated', 'ordered', 'bill_requested'].includes(state)}>
      {stateWord[state] ?? state}
    </Status>
  )
}

export function Card({ title, sub, action, children, style, padded = true, onPress }: { title?: string; sub?: string; action?: ReactNode; children?: ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean; onPress?: () => void }) {
  const { c } = useTheme()
  const { cardPadding } = useLayout()
  const body = (
    <>
      {(title || action) && (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: padded ? 0 : cardPadding, paddingTop: padded ? 0 : cardPadding }}>
          <View style={{ flex: 1, gap: 2 }}>
            {title && <T v="cardTitle" accessibilityRole="header">{title}</T>}
            {sub && <T v="bodyS" c="ink-muted">{sub}</T>}
          </View>
          {action}
        </View>
      )}
      {children}
    </>
  )
  const s: StyleProp<ViewStyle> = [{ backgroundColor: c.surface, borderRadius: radius.md, borderWidth: 1, borderColor: c.line, padding: padded ? cardPadding : 0, gap: 16, overflow: 'hidden' }, style]
  return onPress ? <Press onPress={onPress} style={s}>{body}</Press> : <View style={s}>{body}</View>
}

export function Delta({ value, vs }: { value: number; vs?: string }) {
  const { c } = useTheme()
  const down = value < 0
  const col = down ? c.danger : c.success
  const Icon = down ? ArrowDown : ArrowUp
  return (
    <View accessible accessibilityLabel={`${Math.abs(value).toFixed(1)}% ${down ? 'down' : 'up'}${vs ? ` ${vs}` : ''}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: col, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={11} color={c.surface} strokeWidth={3} />
      </View>
      <T v="statLabel" tabular color={col}>
        {Math.abs(value).toFixed(1)}%{vs ? <T v="statLabel" c="ink-muted">{` ${vs}`}</T> : null}
      </T>
    </View>
  )
}

export function Stat({ label, value, delta, vs, foot, icon, style, tone }: { label: string; value: string; delta?: number; vs?: string; foot?: ReactNode; icon?: ReactNode; style?: StyleProp<ViewStyle>; tone?: ColorToken }) {
  return (
    <Card style={[{ gap: 8, flex: 1, minWidth: 150 }, style]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
          {icon}
          <T v="statLabel" c="ink-muted" numberOfLines={1}>{label}</T>
        </View>
        {delta !== undefined && <Delta value={delta} />}
      </View>
      <T v="statValue" c={tone ?? 'ink'} numberOfLines={1} adjustsFontSizeToFit>{value}</T>
      {foot ? typeof foot === 'string' ? <T v="caption" c="ink-muted">{foot}</T> : foot : null}
      {vs ? <T v="caption" c="ink-muted">{vs}</T> : null}
    </Card>
  )
}

const artXml = (name: string, stroke: string, fills: boolean, fillOpacity: number) => {
  const body = (ART[name] ?? '')
    .replace(/class="f" style="--k:(#[0-9a-fA-F]{3,8})"/g, fills ? `fill="$1" stroke="none" opacity="${fillOpacity}"` : 'display="none"')
    .replace(/ class="[^"]*"/g, '')
  return `<svg viewBox="0 0 64 64" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`
}

export function Art({ name, size = 72, color, fills = true }: { name: ArtName | string; size?: number; color?: string; fills?: boolean }) {
  const { c, name: theme } = useTheme()
  const xml = useMemo(() => artXml(name, color ?? c.ink, fills, theme === 'daylight' ? 0.92 : 0.78), [name, color, c.ink, fills, theme])
  return <SvgXml xml={xml} width={size} height={size} accessibilityElementsHidden importantForAccessibility="no" />
}

const ART_FOOD: Record<string, string> = { momo: 'chicken-steam-momo', chiya: 'masala-chiya', thali: 'thakali-khana-set-veg', lassi: 'sweet-lassi', sekuwa: 'chicken-sekuwa', sel: 'sel-roti-with-aloo', thukpa: 'chicken-thukpa', plate: 'samay-baji' }
const foodSlug = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export const Food = memo(function Food({ name, art, size }: { name?: string; art?: string; size: number }) {
  const src = (name && FOOD[foodSlug(name)]) || (art && FOOD[ART_FOOD[art] ?? ''])
  if (!src) return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}><Art name={art ?? 'plate'} size={size * 0.62} /></View>
  return <Image source={src} style={{ width: size, height: size }} accessibilityIgnoresInvertColors />
})

export function Empty({ art, icon, title, body, action }: { art?: ArtName; icon?: (p: { color: string; size: number }) => ReactNode; title: string; body?: string; action?: ReactNode }) {
  const { c } = useTheme()
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 48, paddingHorizontal: 24 }}>
      {art ? (
        <Art name={art} color={c['ink-muted']} />
      ) : icon ? (
        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c['surface-2'], borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>{icon({ color: c['ink-muted'], size: 22 })}</View>
      ) : null}
      <T v="cardTitle" align="center">{title}</T>
      {body && <T v="bodyS" c="ink-muted" align="center" style={{ maxWidth: 360 }}>{body}</T>}
      {action ? <View style={{ marginTop: 8 }}>{action}</View> : null}
    </View>
  )
}

export function Pill({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  const { c } = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 26, paddingHorizontal: 10, borderRadius: radius.xs, backgroundColor: c['surface-2'], alignSelf: 'flex-start' }}>
      {icon}
      <T v="caption" c="ink-muted" tabular style={{ fontSize: fs.chip }} numberOfLines={1}>{children}</T>
    </View>
  )
}

export function Tag({ label, token = 'accent', min }: { label: string; token?: string; min?: number }) {
  const { c } = useTheme()
  const col = useTone()(token)
  const ink = token === 'ink'
  const plain = token === 'surface-3'
  return (
    <View style={{ height: 24, paddingHorizontal: 10, minWidth: min, borderRadius: radius.xs, alignItems: 'center', justifyContent: 'center', backgroundColor: ink ? c.ink : plain ? c['surface-3'] : alpha(col, 0.16), alignSelf: 'flex-start' }}>
      <T v="caption" style={{ fontFamily: fonts.medium, fontSize: fs.sm, lineHeight: 16 }} color={ink ? c.canvas : plain ? c.ink : mix(col, c.ink, 0.7)} numberOfLines={1}>{label}</T>
    </View>
  )
}

export function ActionTag({ action }: { action: string }) {
  const [label, token] = tagFor(action)
  return <Tag label={label} token={token} min={88} />
}

export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  const { c } = useTheme()
  return (
    <View accessibilityElementsHidden importantForAccessibility="no" style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c['pop-lilac'], alignItems: 'center', justifyContent: 'center' }}>
      <T v="caption" color={c['on-pop']} style={{ fontFamily: fonts.medium, fontSize: size < 30 ? 10 : 12, lineHeight: 14 }}>{initials(name)}</T>
    </View>
  )
}

export function Diet({ veg }: { veg: boolean }) {
  const { c } = useTheme()
  const col = veg ? c.success : c.danger
  return (
    <View accessible accessibilityLabel={veg ? 'Vegetarian' : 'Non-vegetarian'} style={{ width: 16, height: 16, borderWidth: 1.5, borderColor: col, borderRadius: 4, alignItems: 'center', justifyContent: 'center' }}>
      {veg ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: col }} /> : <View style={{ width: 0, height: 0, borderLeftWidth: 4, borderRightWidth: 4, borderBottomWidth: 7, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: col }} />}
    </View>
  )
}

export function Spice({ level }: { level: number }) {
  const { c } = useTheme()
  return (
    <View accessible accessibilityLabel={`Spice ${level} of 3`} style={{ flexDirection: 'row', gap: 2 }}>
      {[1, 2, 3].map((i) => <View key={i} style={{ width: 5, height: 10, borderRadius: 3, backgroundColor: i <= level ? c['pop-rose'] : c['line-strong'] }} />)}
    </View>
  )
}

export function Skeleton({ h = 16, w = '100%', r = 10 }: { h?: number; w?: number | `${number}%`; r?: number }) {
  const { c } = useTheme()
  const reduced = useReducedMotion()
  const [shown, setShown] = useState(false)
  const o = useSharedValue(0.5)
  useEffect(() => {
    const t = setTimeout(() => setShown(true), duration.base)
    return () => clearTimeout(t)
  }, [])
  useEffect(() => {
    if (shown && !reduced) o.value = withRepeat(withTiming(1, { duration: duration.slow * 1.5, easing: Easing.bezier(...ease.io) }), -1, true)
  }, [shown, reduced, o])
  const a = useAnimatedStyle(() => ({ opacity: o.value }))
  if (!shown) return <View style={{ height: h, width: w }} />
  return <Animated.View style={[{ height: h, width: w, borderRadius: r, backgroundColor: c['surface-2'] }, a]} />
}

export function Banner({ tone = 'info', title, body, action }: { tone?: 'info' | 'danger' | 'accent'; title?: string; body: string; action?: ReactNode }) {
  const { c } = useTheme()
  const bg = tone === 'danger' ? c['danger-soft'] : tone === 'accent' ? c['accent-soft'] : c['surface-2']
  const fg = tone === 'danger' ? c.danger : tone === 'accent' ? c['accent-ink'] : c['ink-muted']
  const Icon = tone === 'danger' ? CircleAlert : Info
  return (
    <View accessibilityRole={tone === 'danger' ? 'alert' : undefined} style={{ flexDirection: 'row', gap: 14, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 18, borderRadius: radius.sm, backgroundColor: bg }}>
      <Icon size={20} color={fg} />
      <View style={{ flex: 1, gap: 2 }}>
        {title && <T v="bodySM">{title}</T>}
        <T v="bodyS" c={tone === 'info' ? 'ink-muted' : 'ink'}>{body}</T>
      </View>
      {action}
    </View>
  )
}

const grain = require('../../assets/images/grain.png')

export function Grain() {
  const { c } = useTheme()
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: c['grain-opacity'], mixBlendMode: 'overlay' }}>
      <Image source={grain} resizeMode="repeat" style={{ width: '100%', height: '100%' }} />
    </View>
  )
}

const PLACES: [string, number, number, number][] = [
  ['momo', 16, 20, -8], ['chiya', 176, 8, 6], ['thukpa', 96, 112, 4], ['sel', 240, 132, -10], ['lassi', 20, 196, 10], ['sekuwa', 160, 236, -6], ['thali', 248, 268, 8], ['plate', 72, 300, -4],
]

export function Pattern() {
  const { c } = useTheme()
  const { width, height } = useLayout()
  const xml = useMemo(() => {
    const tile = PLACES.map(([n, x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r} 32 32)">${(ART[n] ?? '').replace(/<[^>]*class="f"[^>]*\/>/g, '').replace(/ class="[^"]*"/g, '')}</g>`).join('')
    const cols = Math.ceil(width / 320) + 1
    const rows = Math.ceil(height / 360) + 1
    let tiles = ''
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) tiles += `<g transform="translate(${i * 320} ${j * 360})">${tile}</g>`
    return `<svg width="${cols * 320}" height="${rows * 360}" fill="none" stroke="${c.ink}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${tiles}</svg>`
  }, [c.ink, width, height])
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: c['pattern-opacity'], overflow: 'hidden' }}>
      <SvgXml xml={xml} />
    </View>
  )
}

export function BrandMark({ size = 32 }: { name?: string; size?: number }) {
  const { c } = useTheme()
  return (
    <View accessibilityElementsHidden importantForAccessibility="no">
      <Logo size={size * 1.2} color={c.accent} ink={c['on-accent']} />
    </View>
  )
}

export function TableTile({ table, onPress, selected, timer, foot, requestLabel, hidePrices }: { table: DiningTable; onPress?: () => void; selected?: boolean; timer?: string; foot?: ReactNode; requestLabel?: string; hidePrices?: boolean }) {
  const { c } = useTheme()
  const toneOf = useTone()
  const st = table.state
  const col = toneOf(stateToken[st] ?? 'status-free')
  const reserved = st === 'reserved'
  const bill = st === 'bill_requested'
  const tint = st === 'free' ? 0 : bill ? 0.12 : st === 'cleaning' ? 0.1 : 0.09
  void hidePrices
  return (
    <Press
      onPress={onPress}
      accessibilityLabel={`Table ${table.label}, ${stateWord[st] ?? st}${table.guests ? `, ${table.guests} guests` : ''}${requestLabel ? `, ${requestLabel}` : ''}`}
      style={{
        height: 136,
        padding: space[4],
        borderRadius: radius.md,
        backgroundColor: reserved ? 'transparent' : tint ? mix(col, c.surface, tint) : c.surface,
        borderWidth: selected ? 2 : bill || reserved ? 1.5 : 1,
        borderColor: selected ? c.ink : bill ? col : reserved ? c['line-strong'] : c.line,
        borderStyle: reserved ? 'dashed' : 'solid',
        justifyContent: 'space-between',
        overflow: 'hidden',
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <T v="tableNum" color={st === 'free' ? col : c.ink} numberOfLines={1}>{table.label}</T>
        {requestLabel ? null : <TableStatus state={st} />}
        {requestLabel ? (
          <View style={{ height: 26, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: c['pop-sky'], flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <BellRing size={13} color={c['on-pop']} />
            <T v="caption" color={c['on-pop']} style={{ fontFamily: fonts.medium, fontSize: fs.sm }}>{requestLabel}</T>
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        {foot ?? <T v="bodyS" c="ink-muted" tabular numberOfLines={1}>{reserved ? table.reservedFor ?? 'Held' : timer ?? `${table.seats} seats`}</T>}
        {table.server && st !== 'free' && !reserved ? <Avatar name={table.server} size={26} /> : null}
      </View>
    </Press>
  )
}

