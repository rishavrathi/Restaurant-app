import { useEffect, useMemo, useRef, useState } from 'react'
import { AccessibilityInfo, Modal, View } from 'react-native'
import Animated, { Easing, FadeIn, FadeInDown, ZoomIn, useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AppWindow, Check, Moon, Shuffle, Sun, Trees } from '@/components/icons'
import { depositFor, fmtDateLong, fmtTime, fmtWeekday, maxParty, money, remote, SEATING, slotsFor, type BookResult, type Seating } from '@resto/core'
import { radius, touch } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Banner, Button, Chip, Field, Food, Input, Press, Rail, Segmented, SlideAction, Stepper, T, toast } from '@/components'
import { useUser } from '@/lib/session'
import { monthDayLabel, Wheel } from '@/views/user/kit'

const pad = (n: number) => String(n).padStart(2, '0')
const SEAT_ICON: Record<Seating, typeof Sun> = { any: Shuffle, window: AppWindow, outdoor: Trees, rooftop: Sun, quiet: Moon }
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function Label({ children, aside }: { children: string; aside?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
      <T v="cardTitle">{children}</T>
      {aside ? <T v="caption" c="ink-muted">{aside}</T> : null}
    </View>
  )
}

export function BookForm({ special, onBooked }: { special?: string; onBooked: (id: string, pay?: boolean) => void }) {
  const { s, user } = useUser()
  const { c } = useTheme()
  const sp = s.specials.find((x) => x.id === special)
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    d.setDate(d.getDate() + i)
    return d
  }), [])
  const [day, setDay] = useState(0)
  const [at, setAt] = useState<string>()
  const [party, setParty] = useState(user?.party ?? 2)
  const [seating, setSeating] = useState<Seating>(user?.seating ?? 'any')
  const all = useMemo(() => slotsFor(s, days[day]!, party, seating), [s.bookings, s.tables, s.settings, days, day, party, seating])
  const times = all.filter((x) => x.free).map((x) => x.at)
  const full = all.length - times.length
  const [slide, setSlide] = useState(0)
  const [bookedId, setBookedId] = useState('')
  const [occasion, setOccasion] = useState('')
  const [note, setNote] = useState('')
  const [period, setPeriod] = useState<'lunch' | 'dinner'>('dinner')
  const [done, setDone] = useState<string>()
  if (!user) return null
  const picked = days[day]!
  const remember = user.occasions.filter((o) => o.date === `${pad(picked.getMonth() + 1)}-${pad(picked.getDate())}`)
  const lunch = times.filter((x) => new Date(x).getHours() < 16)
  const dinner = times.filter((x) => new Date(x).getHours() >= 16)
  const part = period === 'lunch' ? (lunch.length ? 'lunch' : 'dinner') : dinner.length ? 'dinner' : 'lunch'
  const list = part === 'lunch' ? lunch : dinner
  const slot = at && list.includes(at) ? at : list[0]
  const when = sp ? sp.at : slot
  const summary = when ? `${fmtWeekday(when)} ${fmtTime(when)} · ${party}` : ''
  const deposit = depositFor(s, party)

  const submit = async () => {
    const r = await remote<BookResult>('bookTable', { at: when!, party, seating, occasion: occasion || undefined, note: note.trim() || undefined, specialId: sp?.id })
    if (!r.ok || !r.id) {
      toast(r.msg, { tone: 'danger' })
      setSlide((n) => n + 1)
      return
    }
    if (r.deposit) return onBooked(r.id, true)
    setBookedId(r.id)
    setDone(`${fmtDateLong(when!)}, ${fmtTime(when!)} · ${party} ${party === 1 ? 'guest' : 'guests'}`)
  }

  return (
    <View style={{ gap: 24 }}>
      {sp ? (
        <View style={{ alignItems: 'center', gap: 12 }}>
          <Food art={sp.art} size={180} />
          <T v="body" c="ink-muted" align="center">{sp.body}</T>
        </View>
      ) : (
        <View style={{ gap: 16 }}>
          <Label aside={MON[picked.getMonth()]}>When</Label>
          <Rail bleed label="Day">
            {days.map((d, i) => {
              const on = day === i
              return (
                <Press key={i} onPress={() => { setDay(i); setAt(undefined) }} scale={0.97} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : fmtDateLong(d.toISOString())} style={{ width: 56, height: 72, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: on ? c['accent-soft'] : c.surface, borderWidth: 1, borderColor: on ? c['accent-soft'] : c.line }}>
                  <T v="caption" color={on ? c['accent-ink'] : c['ink-muted']}>{i === 0 ? 'Today' : fmtWeekday(d.toISOString())}</T>
                  <T v="title" color={on ? c['accent-ink'] : c.ink} tabular>{d.getDate()}</T>
                </Press>
              )
            })}
          </Rail>
          {times.length ? (
            <View style={{ gap: 12 }}>
              {lunch.length && dinner.length ? <Segmented block label="Meal" value={part} onChange={setPeriod} items={[{ value: 'lunch', label: 'Lunch', count: lunch.length }, { value: 'dinner', label: 'Dinner', count: dinner.length }]} /> : null}
              <Wheel
                key={`${day}-${part}`}
                horizontal
                size={84}
                label="Time"
                values={list}
                value={slot!}
                onChange={setAt}
                render={(v, on) => (
                  <View style={{ height: 56, justifyContent: 'center' }}>
                    <T v={on ? 'title' : 'bodySM'} c={on ? 'ink' : 'ink-muted'} tabular numberOfLines={1}>{fmtTime(v)}</T>
                  </View>
                )}
              />
            </View>
          ) : (
            <Banner body={full ? `Every table for ${party} is taken that day. Try another day, or walk in and join the waitlist.` : 'No times left that day. Pick another.'} />
          )}
          {times.length && full ? <T v="caption" c="ink-muted">{full} {full === 1 ? 'time is' : 'times are'} full for {party} and hidden.</T> : null}
        </View>
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: touch.staff }}>
        <View style={{ flex: 1 }}>
          <T v="cardTitle">Guests</T>
          <T v="caption" c="ink-muted">{deposit ? `${money(s, deposit)} deposit, taken off your bill. Free to cancel up to ${s.settings.freeCancelHours} hours before.` : `Over ${maxParty(s)}? Call us and we set up the long table.`}</T>
        </View>
        <Stepper label="Guests" value={party} min={1} max={sp ? 30 : maxParty(s)} onChange={(n) => { setParty(n) }} />
      </View>

      <View style={{ gap: 10 }}>
        <Label>Seating</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(Object.keys(SEATING) as Seating[]).map((k) => {
            const I = SEAT_ICON[k]
            const on = seating === k
            return (
              <Press key={k} onPress={() => { setSeating(k) }} scale={0.97} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={SEATING[k]} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: on ? c['accent-soft'] : c.surface, borderWidth: 1, borderColor: on ? c['accent-soft'] : c.line }}>
                <I size={16} color={on ? c['accent-ink'] : c['ink-muted']} />
                <T v="bodySM" color={on ? c['accent-ink'] : c.ink}>{SEATING[k]}</T>
              </Press>
            )
          })}
        </View>
      </View>

      <Field label="Occasion" help={remember.length ? `${remember.map((o) => `${o.label} on ${monthDayLabel(o.date)}`).join(', ')}. We will have something ready.` : 'Optional.'}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {[...new Set([...user.occasions.map((o) => o.label), 'Birthday', 'Anniversary', 'Business'])].map((o) => <Chip key={o} label={o} selected={occasion === o} onPress={() => setOccasion(occasion === o ? '' : o)} />)}
        </View>
      </Field>
      <Field label="Note">
        <Input value={note} onChangeText={setNote} placeholder="High chair, wheelchair access, a cake" accessibilityLabel="Note" />
      </Field>
      <Booked summary={done} onDone={() => onBooked(bookedId)} />
      <SlideAction key={slide} height={64} label={deposit ? `Slide to hold · ${summary}` : `Slide to book · ${summary}`} doneLabel={deposit ? 'Holding your table' : 'Booking your table'} disabled={!when} disabledLabel="Pick a time first" onCommit={submit} />
    </View>
  )
}

function Booked({ summary, onDone }: { summary?: string; onDone: () => void }) {
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const reduced = useReducedMotion()
  const ease = Easing.bezier(0.23, 1, 0.32, 1)
  const fired = useRef(false)
  const doneRef = useRef(onDone)
  useEffect(() => {
    doneRef.current = onDone
  })
  const finish = () => {
    if (fired.current) return
    fired.current = true
    doneRef.current()
  }
  useEffect(() => {
    if (!summary) return
    fired.current = false
    AccessibilityInfo.announceForAccessibility(`Table booked. ${summary}`)
    const t = setTimeout(finish, 2400)
    return () => clearTimeout(t)
  }, [summary])
  return (
    <Modal visible={!!summary} transparent={false} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={finish}>
      <View accessibilityViewIsModal style={{ flex: 1, backgroundColor: c.canvas, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingTop: insets.top, paddingBottom: insets.bottom + 24, gap: 20 }}>
        <Animated.View entering={reduced ? undefined : ZoomIn.springify().damping(14).stiffness(180)} style={{ width: 112, height: 112, borderRadius: 56, backgroundColor: c.success, alignItems: 'center', justifyContent: 'center' }}>
          <Check size={56} color={c.canvas} strokeWidth={3} />
        </Animated.View>
        <Animated.View entering={reduced ? undefined : FadeInDown.delay(120).duration(260).easing(ease)} style={{ alignItems: 'center', gap: 8 }}>
          <T v="headline" align="center" accessibilityRole="header">Table booked</T>
          {summary ? <T v="body" align="center" tabular>{summary}</T> : null}
          <T v="bodyS" c="ink-muted" align="center">A confirmation is on its way to your email.</T>
        </Animated.View>
        <Animated.View entering={reduced ? undefined : FadeIn.delay(260).duration(200)} style={{ alignSelf: 'stretch' }}>
          <Button block variant="primary" label="See your booking" onPress={finish} />
        </Animated.View>
      </View>
    </Modal>
  )
}
