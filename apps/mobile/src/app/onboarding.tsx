import { useEffect, useState, type ReactNode } from 'react'
import { View } from 'react-native'
import Animated, { FadeIn, FadeOut, LinearTransition, useReducedMotion, withDelay, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Redirect, router, useLocalSearchParams } from 'expo-router'
import { ArrowLeft, X, Moon, Shuffle, Sun, Trees, AppWindow } from '@/components/icons'
import { ALLERGENS, AVOIDS, DIETS, finishOnboarding, SEATING, updateUser, usernameTaken, type Allergen, type DinerDiet, type Seating, type User } from '@resto/core'
import { fonts, radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Art, Button, IconButton, Logo, Press, Switch, T, toast } from '@/components'
import { haptic, useKeyboard, useLayout } from '@/lib/hooks'
import { useUser } from '@/lib/session'
import { askPermission } from '@/lib/notify'
import { easeOut } from '@/views/intro/stage'
import { BigText, Bubbles, Carousel, ChoiceCard, Dial, Heat, Wheel } from '@/views/user/kit'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const pad = (n: number) => String(n).padStart(2, '0')
const YEAR = new Date().getFullYear()

const DIET_ART: Record<DinerDiet, [string, string]> = {
  nonveg: ['Butter chicken', 'Meat, fish, all of it'],
  veg: ['Thakali khana set, veg', 'No meat or fish'],
  eggetarian: ['Bara with egg', 'Veg, plus eggs'],
  vegan: ['Chana masala', 'No animal products'],
  jain: ['Dal tadka', 'No root vegetables'],
  halal: ['Mutton biryani', 'Halal meat only'],
  no_onion_garlic: ['Veg steam momo', 'Everything else is fine'],
}
const SPICE = [
  { title: 'No heat', sub: 'Keep it gentle' },
  { title: 'Mild', sub: 'A little warmth' },
  { title: 'Medium', sub: 'Proper Nepali heat' },
  { title: 'Hot', sub: 'Bring the timur' },
]
const OCCASIONS = ['Anniversary', 'Partner’s birthday', 'Parent’s birthday', 'Kid’s birthday', 'Work anniversary']
const SEAT_ICON: Record<Seating, typeof Sun> = { any: Shuffle, window: AppWindow, outdoor: Trees, rooftop: Sun, quiet: Moon }

type Part = { from: string; title: string; body: string }
const PARTS: Part[] = [
  { from: 'name', title: 'About you', body: 'Four quick ones, so we know who walked in.' },
  { from: 'diet', title: 'Your taste', body: 'Swipe through the menu. We learn what to put in front of you.' },
  { from: 'party', title: 'Your table', body: 'How you like to sit, and the dates worth a treat.' },
]
const grow = LinearTransition.duration(300).easing(easeOut)

const rise = (x: number, y: number, delay = 0, ms = 320) => () => {
  'worklet'
  return {
    initialValues: { opacity: 0, transform: [{ translateX: x }, { translateY: y }] },
    animations: {
      opacity: withDelay(delay, withTiming(1, { duration: ms * 0.75, easing: easeOut })),
      transform: [{ translateX: withDelay(delay, withTiming(0, { duration: ms, easing: easeOut })) }, { translateY: withDelay(delay, withTiming(0, { duration: ms, easing: easeOut })) }],
    },
  }
}

const drop = (m: number) => () => {
  'worklet'
  return {
    initialValues: { opacity: 0, transform: [{ translateY: -36 * m }, { rotate: `${-8 * m}deg` }, { scale: 1 - 0.06 * m }] },
    animations: { opacity: withTiming(1, { duration: 280, easing: easeOut }), transform: [{ translateY: withTiming(0, { duration: 640, easing: easeOut }) }, { rotate: withTiming('0deg', { duration: 640, easing: easeOut }) }, { scale: withTiming(1, { duration: 640, easing: easeOut }) }] },
  }
}

type Step = { key: string; title: string; sub?: string; primary?: string; secondary?: string; onSecondary?: () => void; body: ReactNode; keyboard?: boolean }

export default function Onboarding() {
  const { s, user } = useUser()
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const { gutter } = useLayout()
  const kb = useKeyboard()
  const reduced = useReducedMotion()
  const [step, setStepRaw] = useState(0)
  const [dir, setDir] = useState(1)
  const setStep = (n: number) => {
    setDir(n >= step ? 1 : -1)
    setStepRaw(n)
  }
  const [draft, setDraft] = useState<Partial<User>>({})
  const [referral, setReferral] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [likeAt, setLikeAt] = useState(0)
  const [drinkAt, setDrinkAt] = useState(0)
  const [occ, setOcc] = useState('')
  const [occDate, setOccDate] = useState(`${pad(new Date().getMonth() + 1)}-01`)
  const { edit } = useLocalSearchParams<{ edit?: string }>()
  const [curtain, setCurtain] = useState<number | null>(edit ? null : 0)
  const [seen, setSeen] = useState<number[]>(edit ? [0, 1, 2] : [0])
  if (!user) return <Redirect href="/sign-in" />
  if (user.onboarded && !done && !edit) return <Redirect href="/user" />
  const v = { ...user, ...draft } as User
  const set = (p: Partial<User>) => {
    setDraft((d) => ({ ...d, ...p }))
    setError('')
  }
  const cats = [...s.categories].sort((a, b) => a.order - b.order)
  const dishOf = (catId: string) => s.menu.find((m) => m.categoryId === catId)?.name ?? ''
  const drinks = s.menu.filter((m) => m.categoryId === 'drinks' || m.categoryId === 'bar').slice(0, 10)
  const age = v.birthYear ? YEAR - v.birthYear : 25
  const month = v.birthday ? Number(v.birthday.slice(0, 2)) : new Date().getMonth() + 1
  const day = v.birthday ? Number(v.birthday.slice(3)) : 1
  const daysIn = new Date(2024, month, 0).getDate()

  const steps: Step[] = [
    { key: 'name', title: 'What should we call you?', sub: 'It goes on your bookings.', keyboard: true, body: <BigText value={v.name} onChangeText={(t) => set({ name: t })} placeholder="Your name" autoFocus autoComplete="name" textContentType="name" accessibilityLabel="Name" returnKeyType="next" onSubmitEditing={() => next()} /> },
    { key: 'user', title: 'Pick a username', sub: 'It shows on referrals and reviews.', keyboard: true, body: <BigText prefix="@" value={v.username} onChangeText={(t) => set({ username: t.replace(/\s/g, '').toLowerCase() })} autoFocus autoCapitalize="none" autoCorrect={false} accessibilityLabel="Username" returnKeyType="next" onSubmitEditing={() => next()} /> },
    { key: 'age', title: 'How old are you?', sub: 'Drag along the dial.', secondary: 'Rather not say', onSecondary: () => { set({ birthYear: undefined }); go() }, body: <Dial label="Age" unit="years" min={13} max={90} value={age} onChange={(a) => set({ birthYear: YEAR - a })} /> },
    {
      key: 'birthday',
      title: 'When is your birthday?',
      sub: 'A treat is waiting that week.',
      secondary: 'Skip',
      onSecondary: () => go(),
      body: (
        <View style={{ flexDirection: 'row', gap: 12, alignSelf: 'stretch' }}>
          <View style={{ flex: 3 }}>
            <Wheel label="Birthday month" values={MONTHS.map((_, i) => i + 1)} value={month} onChange={(m) => set({ birthday: `${pad(m)}-${pad(Math.min(day, new Date(2024, m, 0).getDate()))}` })} render={(m, on) => <T v={on ? 'title' : 'body'} c={on ? 'ink' : 'ink-muted'}>{MONTHS[m - 1]}</T>} />
          </View>
          <View style={{ flex: 2 }}>
            <Wheel key={daysIn} label="Birthday day" values={Array.from({ length: daysIn }, (_, i) => i + 1)} value={Math.min(day, daysIn)} onChange={(d) => set({ birthday: `${pad(month)}-${pad(d)}` })} render={(d, on) => <T v={on ? 'title' : 'body'} c={on ? 'ink' : 'ink-muted'} tabular>{d}</T>} />
          </View>
        </View>
      ),
    },
    {
      key: 'diet',
      title: 'How do you eat?',
      sub: 'Swipe, then pick yours.',
      primary: 'This is me',
      body: (() => {
        const list = Object.keys(DIETS) as DinerDiet[]
        return <Carousel label="Diet" items={list} index={Math.max(0, list.indexOf(v.diet))} onIndex={(i) => set({ diet: list[i]! })} render={(d, _, on) => <ChoiceCard name={DIET_ART[d][0]} title={DIETS[d]} sub={DIET_ART[d][1]} active={on} picked={v.diet === d} onPress={() => set({ diet: d })} />} />
      })(),
    },
    {
      key: 'allergy',
      title: 'Any allergies?',
      sub: 'We warn you before you add a dish, and tell the kitchen.',
      primary: 'Done',
      secondary: 'No allergies',
      onSecondary: () => { set({ allergies: [] }); go() },
      body: <Bubbles label="Allergies" items={(Object.keys(ALLERGENS) as Allergen[]).map((a) => ({ value: a, label: ALLERGENS[a] }))} value={v.allergies} onChange={(a) => set({ allergies: a })} />,
    },
    {
      key: 'likes',
      title: 'What do you love?',
      sub: `${likeAt + 1} of ${cats.length}`,
      primary: 'I love these',
      secondary: 'Not for me',
      onSecondary: () => swipe(cats.map((x) => x.id), 'likes', likeAt, setLikeAt, false),
      body: <Carousel label="Dishes you like" items={cats} index={likeAt} onIndex={setLikeAt} render={(cat, i, on) => <ChoiceCard name={dishOf(cat.id)} title={cat.name} active={on} picked={v.likes.includes(cat.id)} onPress={() => { setLikeAt(i); toggle('likes', cat.id) }} />} />,
    },
    {
      key: 'spice',
      title: 'How hot do you like it?',
      primary: 'That’s me',
      body: <Heat label="Spice level" levels={SPICE} value={v.spice} onChange={(i) => set({ spice: i })} />,
    },
    {
      key: 'drinks',
      title: 'Your kind of drink?',
      sub: drinks.length ? `${drinkAt + 1} of ${drinks.length}` : undefined,
      primary: 'I love this',
      secondary: 'Not for me',
      onSecondary: () => swipe(drinks.map((x) => x.id), 'drinks', drinkAt, setDrinkAt, false),
      body: <Carousel label="Drinks" items={drinks} index={drinkAt} onIndex={setDrinkAt} render={(m, i, on) => <ChoiceCard name={m.name} title={m.name} active={on} picked={v.drinks.includes(m.id)} onPress={() => { setDrinkAt(i); toggle('drinks', m.id) }} />} />,
    },
    {
      key: 'avoid',
      title: 'Anything you skip?',
      sub: 'Not an allergy, just not for you.',
      primary: 'Next',
      secondary: 'I eat everything',
      onSecondary: () => { set({ avoid: [] }); go() },
      body: <Bubbles label="Ingredients you avoid" items={AVOIDS.map((a) => ({ value: a, label: a[0]!.toUpperCase() + a.slice(1) }))} value={v.avoid} onChange={(a) => set({ avoid: a })} />,
    },
    {
      key: 'party',
      title: 'Usually how many of you?',
      sub: 'Bookings start with this.',
      body: (
        <View style={{ alignSelf: 'stretch', alignItems: 'center', gap: 20 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, minHeight: 28, maxWidth: 260 }}>
            {Array.from({ length: Math.min(v.party, 12) }, (_, i) => (
              <Animated.View key={i} entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} layout={LinearTransition} style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: c.accent }} />
            ))}
          </View>
          <View style={{ marginHorizontal: -gutter, alignSelf: 'stretch' }}>
            <Wheel horizontal size={72} label="Party size" values={Array.from({ length: 20 }, (_, i) => i + 1)} value={v.party} onChange={(p) => set({ party: p })} render={(p, on) => <T v={on ? 'displayL' : 'displayM'} c={on ? 'ink' : 'ink-muted'} tabular style={{ height: 88, lineHeight: 88 }}>{p}</T>} />
          </View>
          <T v="body" c="ink-muted">{v.party === 1 ? 'Just me' : `${v.party} guests`}</T>
        </View>
      ),
    },
    {
      key: 'seat',
      title: 'Where do you like to sit?',
      primary: 'Sounds right',
      body: (() => {
        const list = Object.keys(SEATING) as Seating[]
        return (
          <Carousel
            label="Seating"
            items={list}
            index={Math.max(0, list.indexOf(v.seating))}
            onIndex={(i) => set({ seating: list[i]! })}
            render={(k, _, on) => {
              const I = SEAT_ICON[k]
              return <ChoiceCard icon={<View style={{ width: 132, height: 132, borderRadius: 66, backgroundColor: c['accent-soft'], alignItems: 'center', justifyContent: 'center' }}><I size={56} color={c['accent-ink']} strokeWidth={1.6} /></View>} title={SEATING[k]} active={on} picked={v.seating === k} onPress={() => set({ seating: k })} />
            }}
          />
        )
      })(),
    },
    {
      key: 'occasion',
      title: 'A date to remember?',
      sub: 'We send a treat the week before.',
      primary: occ ? 'Remember it' : 'Next',
      body: (
        <View style={{ alignSelf: 'stretch', alignItems: 'center', gap: 20 }}>
          {edit && v.occasions.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
              {v.occasions.map((o) => (
                <Press key={o.label} onPress={() => set({ occasions: v.occasions.filter((x) => x.label !== o.label) })} accessibilityLabel={`Forget ${o.label}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingLeft: 14, paddingRight: 10, borderRadius: radius.pill, backgroundColor: c['accent-soft'] }}>
                  <T v="bodySM" c="accent-ink">{o.label} · {Number(o.date.slice(3))} {MONTHS[Number(o.date.slice(0, 2)) - 1]!.slice(0, 3)}</T>
                  <X size={16} color={c['accent-ink']} />
                </Press>
              ))}
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
            {OCCASIONS.map((o) => (
              <Press key={o} onPress={() => { haptic.light(); setOcc(occ === o ? '' : o) }} scale={0.96} accessibilityRole="radio" accessibilityState={{ selected: occ === o }} accessibilityLabel={o} style={{ height: 44, paddingHorizontal: 16, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: occ === o ? c.accent : c.surface, borderWidth: 1, borderColor: occ === o ? c.accent : c.line }}>
                <T v="bodySM" color={occ === o ? c['on-accent'] : c.ink}>{o}</T>
              </Press>
            ))}
          </View>
          {occ ? (
            <Animated.View entering={FadeIn.duration(180)} style={{ flexDirection: 'row', gap: 12, alignSelf: 'stretch' }}>
              <View style={{ flex: 3 }}>
                <Wheel rows={3} label={`${occ} month`} values={MONTHS.map((_, i) => i + 1)} value={Number(occDate.slice(0, 2))} onChange={(m) => setOccDate(`${pad(m)}-${pad(Math.min(Number(occDate.slice(3)), new Date(2024, m, 0).getDate()))}`)} render={(m, on) => <T v={on ? 'title' : 'body'} c={on ? 'ink' : 'ink-muted'}>{MONTHS[m - 1]}</T>} />
              </View>
              <View style={{ flex: 2 }}>
                <Wheel rows={3} key={occDate.slice(0, 2)} label={`${occ} day`} values={Array.from({ length: new Date(2024, Number(occDate.slice(0, 2)), 0).getDate() }, (_, i) => i + 1)} value={Number(occDate.slice(3))} onChange={(d) => setOccDate(`${occDate.slice(0, 2)}-${pad(d)}`)} render={(d, on) => <T v={on ? 'title' : 'body'} c={on ? 'ink' : 'ink-muted'} tabular>{d}</T>} />
              </View>
            </Animated.View>
          ) : null}
        </View>
      ),
    },
    { key: 'ref', title: 'Got a friend’s code?', sub: 'You both get points after your first visit.', secondary: 'I don’t have one', onSecondary: () => { setReferral(''); go() }, keyboard: true, body: <BigText value={referral} onChangeText={(t) => setReferral(t.toUpperCase().replace(/\s/g, ''))} placeholder="FRIEND" autoCapitalize="characters" autoCorrect={false} accessibilityLabel="Referral code" /> },
    {
      key: 'offers',
      title: 'Offers by email?',
      sub: 'A few a month at most. Receipts and reminders arrive either way.',
      primary: 'Yes, send them',
      secondary: 'Not now',
      onSecondary: () => { set({ emailOffers: false }); finish({ emailOffers: false }) },
      body: (
        <View style={{ alignSelf: 'stretch', alignItems: 'center', gap: 28 }}>
          <View style={{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, minHeight: 64, borderRadius: radius.md, backgroundColor: c.surface }}>
            <T v="bodySM" style={{ flex: 1 }}>Remind me before bookings</T>
            <Switch label="Booking reminders" value={v.push.bookings} onChange={(on) => set({ push: { ...v.push, bookings: on } })} />
          </View>
        </View>
      ),
    },
  ]

  function put(field: 'likes' | 'drinks', list: string[]) {
    set(field === 'likes' ? { likes: list } : { drinks: list })
  }

  function toggle(field: 'likes' | 'drinks', id: string) {
    haptic.light()
    put(field, v[field].includes(id) ? v[field].filter((x) => x !== id) : [...v[field], id])
  }

  function swipe(ids: string[], field: 'likes' | 'drinks', at: number, setAt: (i: number) => void, love: boolean) {
    const id = ids[at]
    if (id) {
      const has = v[field].includes(id)
      if (love && !has) put(field, [...v[field], id])
      if (!love && has) put(field, v[field].filter((x) => x !== id))
    }
    if (love) haptic.commit()
    if (at < ids.length - 1) setAt(at + 1)
    else go()
  }

  function go() {
    setError('')
    if (step >= steps.length - 1) return
    const n = step + 1
    const part = PARTS.findIndex((x) => x.from === steps[n]!.key)
    if (part > 0 && !seen.includes(part)) {
      setSeen([...seen, part])
      setCurtain(part)
    }
    setStep(n)
  }

  function finish(extra: Partial<User> = {}) {
    updateUser({ ...draft, ...extra, name: v.name.trim(), username: v.username.trim().toLowerCase() })
    const r = finishOnboarding(referral)
    if (!r.ok) {
      setStep(steps.findIndex((x) => x.key === 'ref'))
      return setError(r.msg)
    }
    haptic.success()
    if (v.push.bookings || extra.emailOffers) askPermission().catch(() => false)
    setDone(true)
  }

  const at = edit ? Math.max(0, steps.findIndex((x) => x.key === edit)) : step

  function next() {
    const key = steps[at]!.key
    if (key === 'name' && !v.name.trim()) return setError('Type your name to carry on.')
    if (key === 'name' && !v.username) set({ username: v.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20) })
    if (key === 'user') {
      if (!/^[a-z0-9_.]{3,20}$/.test(v.username)) return setError('3 to 20 letters, numbers, dots or underscores.')
      if (usernameTaken(s, v.username)) return setError('Someone already has that one. Try another.')
    }
    const occasion = key === 'occasion' && occ ? { occasions: [...v.occasions.filter((o) => o.label !== occ), { label: occ, date: occDate }] } : {}
    const fill = { ...(key === 'age' && !v.birthYear ? { birthYear: YEAR - age } : {}), ...(key === 'birthday' && !v.birthday ? { birthday: `${pad(month)}-${pad(day)}` } : {}) }
    if (edit) {
      updateUser({ ...draft, ...fill, ...occasion, name: v.name.trim(), username: v.username.trim().toLowerCase() })
      haptic.success()
      toast('Saved.')
      return router.back()
    }
    if (occ) setOcc('')
    if (key === 'likes') return swipe(cats.map((x) => x.id), 'likes', likeAt, setLikeAt, true)
    if (key === 'drinks' && drinks.length) return swipe(drinks.map((x) => x.id), 'drinks', drinkAt, setDrinkAt, true)
    if (key === 'offers') return finish({ emailOffers: true })
    if (key === 'age' && !v.birthYear) updateUser({ birthYear: YEAR - age })
    if (key === 'birthday' && !v.birthday) updateUser({ birthday: `${pad(month)}-${pad(day)}` })
    updateUser({ ...draft, ...occasion, name: v.name.trim(), username: v.username.trim().toLowerCase() })
    haptic.light()
    go()
  }


  if (done) return <Done name={v.name.split(' ')[0] ?? ''} points={s.loyalty.welcome} />

  const cur = steps[at]!
  const starts = PARTS.map((x) => steps.findIndex((y) => y.key === x.from))
  const partAt = (i: number) => starts.filter((x) => x <= i).length - 1
  const intro = curtain !== null
  const part = curtain ?? partAt(at)
  const P = PARTS[part]!
  const from = starts[part]!
  const to = starts[part + 1] ?? steps.length
  const optional = !edit && !intro && step >= 2 && !cur.secondary
  const dx = reduced ? 0 : 18 * dir
  const view = intro ? `intro-${part}` : cur.key
  const px = gutter - 10
  const back = () => {
    setError('')
    setCurtain(null)
    setStep(step - 1)
  }
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas, paddingTop: insets.top + 8, paddingBottom: kb ? kb + 10 : insets.bottom + 10, paddingHorizontal: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, height: 48, paddingHorizontal: px }}>
        <View style={{ width: 48 }}>{edit ? <IconButton icon={(p) => <X {...p} />} label="Close" onPress={() => router.back()} /> : step > 0 ? <IconButton icon={(p) => <ArrowLeft {...p} />} label="Back" onPress={back} /> : <Logo size={36} />}</View>
        <View style={{ flex: 1, alignItems: 'center' }} accessible accessibilityLabel={edit ? undefined : `${P.title}, question ${step - from + 1} of ${to - from}`}>
          {!edit ? <Dots at={step} count={steps.length} part={partAt} /> : null}
        </View>
        <View style={{ width: 48, alignItems: 'flex-end' }}>
          {optional ? <Press onPress={go} accessibilityLabel="Skip this question" style={{ height: 44, justifyContent: 'center' }}><T v="bodySM" c="ink-muted">Skip</T></Press> : null}
        </View>
      </View>

      <View style={{ flex: 1, justifyContent: 'flex-end', paddingHorizontal: px, paddingBottom: 20, overflow: 'hidden' }}>
        <Animated.View key={view} entering={rise(dx, 0)} exiting={FadeOut.duration(120)} style={{ gap: 10 }}>
          <T v="headline" accessibilityRole="header" style={intro ? { fontSize: 44, lineHeight: 48, letterSpacing: -1 } : { fontSize: 34, lineHeight: 40, letterSpacing: -0.7 }}>{intro ? P.title : cur.title}</T>
          {intro || cur.sub ? <T v="body" c="ink-muted">{intro ? P.body : cur.sub}</T> : null}
        </Animated.View>
      </View>

      <Animated.View layout={grow} style={{ borderRadius: 28, borderCurve: 'continuous', backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, overflow: 'hidden' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 46, paddingHorizontal: px, borderBottomWidth: 1, borderBottomColor: c.line }}>
          <T v="statLabel" c="ink-muted">{intro ? `Part ${part + 1} of ${PARTS.length}` : P.title}</T>
          {!edit ? <T v="statLabel" c="ink-faint" tabular>{intro ? `${to - from} questions` : `${step - from + 1} of ${to - from}`}</T> : null}
        </View>
        <Animated.View key={view} entering={rise(dx, 0, 60)} exiting={FadeOut.duration(120)} style={{ paddingHorizontal: px, paddingVertical: intro ? 6 : 24, alignItems: 'center' }}>
          {intro ? (
            <View style={{ alignSelf: 'stretch' }}>
              {steps.slice(from, to).map((x, i) => (
                <Animated.View key={x.key} entering={rise(0, reduced ? 0 : 10, 100 + i * 50)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, height: 50, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
                  <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c['surface-2'], alignItems: 'center', justifyContent: 'center' }}>
                    <T v="statLabel" tabular>{i + 1}</T>
                  </View>
                  <T v="body" numberOfLines={1} style={{ flex: 1 }}>{x.title}</T>
                </Animated.View>
              ))}
            </View>
          ) : (
            cur.body
          )}
          {error ? <Animated.View entering={FadeIn.duration(160)} style={{ marginTop: 16 }}><T v="bodySM" c="danger" align="center" accessibilityRole="alert">{error}</T></Animated.View> : null}
        </Animated.View>
        <View style={{ flexDirection: 'row', gap: 10, padding: 12, borderTopWidth: 1, borderTopColor: c.line }}>
          {!intro && !edit && cur.secondary ? <Button size="xl" variant="secondary" label={cur.secondary} onPress={cur.onSecondary} style={{ flex: 1, paddingHorizontal: 12 }} /> : null}
          <Button size="xl" variant="primary" label={intro ? 'Let’s go' : edit ? 'Save' : cur.primary ?? 'Next'} onPress={intro ? () => setCurtain(null) : next} style={{ flex: 1.3, paddingHorizontal: 12 }} />
        </View>
      </Animated.View>
    </View>
  )
}

function Dots({ at, count, part }: { at: number; count: number; part: (i: number) => number }) {
  const { c } = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      {Array.from({ length: count }, (_, i) => (
        <Animated.View key={i} style={{ width: i === at ? 20 : 6, height: 6, borderRadius: 3, marginLeft: i && part(i) !== part(i - 1) ? 6 : 0, backgroundColor: i <= at ? c.accent : c['surface-3'], transitionProperty: ['width', 'backgroundColor'], transitionDuration: 260, transitionTimingFunction: 'ease-out' }} />
      ))}
    </View>
  )
}

function Count({ to, color }: { to: number; color: string }) {
  const reduced = useReducedMotion()
  const [n, setN] = useState(reduced ? to : 0)
  useEffect(() => {
    if (reduced) return
    const t0 = Date.now() + 420
    const id = setInterval(() => {
      const k = Math.min(1, Math.max(0, (Date.now() - t0) / 900))
      setN(Math.round(to * (1 - Math.pow(1 - k, 3))))
      if (k >= 1) clearInterval(id)
    }, 16)
    return () => clearInterval(id)
  }, [to, reduced])
  return <T v="displayL" tabular color={color} style={{ fontSize: 44, lineHeight: 48 }}>+{n}</T>
}

function Done({ name, points }: { name: string; points: number }) {
  const { c } = useTheme()
  const insets = useSafeAreaInsets()
  const { gutter } = useLayout()
  const reduced = useReducedMotion()
  const m = reduced ? 0 : 1
  const ink = c['on-accent']
  const now = new Date()
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 10, paddingHorizontal: 10 }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ transform: [{ rotate: '-5deg' }] }}>
          <Animated.View entering={drop(m)} style={{ width: 228, height: 300, borderRadius: 24, borderCurve: 'continuous', backgroundColor: c.accent, overflow: 'hidden', padding: 22, justifyContent: 'space-between' }}>
            <View pointerEvents="none" style={{ position: 'absolute', right: -54, top: -40, opacity: 0.18 }}><Art name="momo" size={170} color={ink} fills={false} /></View>
            <View pointerEvents="none" style={{ position: 'absolute', left: -46, bottom: -50, opacity: 0.18 }}><Art name="chiya" size={150} color={ink} fills={false} /></View>
            <T v="statLabel" color={ink}>Member card</T>
            <T v="headline" color={ink} numberOfLines={2} style={{ fontFamily: fonts.serif, fontSize: 32, lineHeight: 38 }}>{name}</T>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
              <View>
                <Count to={points} color={ink} />
                <T v="bodyS" color={ink}>welcome points</T>
              </View>
              <T v="bodyS" color={ink} tabular>{now.getDate()} {MONTHS[now.getMonth()]!.slice(0, 3)} {now.getFullYear()}</T>
            </View>
          </Animated.View>
        </View>
      </View>
      <Animated.View entering={rise(0, reduced ? 0 : 28, 220, 420)} style={{ borderRadius: 28, borderCurve: 'continuous', backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, overflow: 'hidden' }}>
        <View style={{ alignItems: 'center', gap: 8, paddingHorizontal: gutter - 10, paddingVertical: 24 }}>
          <T v="headline" align="center" accessibilityRole="header" style={{ fontSize: 34, lineHeight: 40, letterSpacing: -0.6 }}>Welcome, {name}.</T>
          <T v="body" c="ink-muted" align="center">Your welcome points are on your card, and a masala chiya is waiting in your offers.</T>
        </View>
        <View style={{ padding: 12, borderTopWidth: 1, borderTopColor: c.line }}>
          <Button block size="xl" variant="primary" label="Open my card" onPress={() => router.replace('/user')} />
        </View>
      </Animated.View>
    </View>
  )
}
