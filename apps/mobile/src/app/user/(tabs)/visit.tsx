import { useState } from 'react'
import { Linking, View } from 'react-native'
import { router } from 'expo-router'
import { ArrowUpRight, ChevronRight } from '@/components/icons'
import { fmtDateLong, fmtTime, joinWait, leaveWait, money, quoteFor, userBookings, userWait, waitPosition } from '@resto/core'
import { radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Button, SlideAction, Food, Press, Section, Status, T, toast } from '@/components'
import { BOOKING_STATUS as STATUS } from '@/views/user/preorder'
import { useUser } from '@/lib/session'
import { useTick } from '@/lib/hooks'
import { UserScreen } from '@/views/user/head'
import { Carousel, Ring, Wheel } from '@/views/user/kit'
import { BookForm } from '@/views/user/book-form'

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function Visit() {
  const { s, user } = useUser()
  const { c } = useTheme()
  const [party, setParty] = useState(user?.party ?? 2)
  const [event, setEvent] = useState(0)
  const [booked, setBooked] = useState(0)
  useTick(15_000)
  if (!user) return null
  const since = new Date(Date.now() - 3 * 3_600_000).toISOString()
  const upcoming = userBookings(s, user).filter((b) => b.at > since && ['held', 'requested', 'confirmed', 'arrived', 'seated'].includes(b.status))
  const quote = quoteFor(s, party)
  const wait = userWait(s, user)
  const pos = wait ? waitPosition(s, wait.id) : 0
  const waiting = s.waitlist.filter((w) => w.status === 'waiting').length
  const directions = () => Linking.openURL(`https://maps.google.com/?q=${encodeURIComponent(`${s.settings.restaurant}, ${s.settings.address}`)}`).catch(() => toast('No maps app could open the address.', { tone: 'danger' }))
  const hm = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
  const mins = new Date().getHours() * 60 + new Date().getMinutes()
  const open = mins >= hm(s.settings.opensAt) && mins < hm(s.settings.closesAt)
  const call = () => Linking.openURL(`tel:${s.settings.phone.replace(/[^\d+]/g, '')}`).catch(() => toast(`This device cannot call. The number is ${s.settings.phone}.`, { tone: 'danger' }))
  return (
    <UserScreen title="Visit">
      <Section title="Book a table">
        <BookForm key={booked} onBooked={(id, pay) => { setBooked((n) => n + 1); router.push({ pathname: '/user/booking/[id]', params: pay ? { id, pay: '1' } : { id } }) }} />
      </Section>

      {upcoming.length ? (
        <Section title="Your bookings">
          <View style={{ gap: 12 }}>
            {upcoming.map((b) => {
              const sp = s.specials.find((x) => x.id === b.specialId)
              const items = (b.preorder ?? []).reduce((a, l) => a + l.qty, 0)
              const d = new Date(b.at)
              return (
                <Press key={b.id} onPress={() => router.push({ pathname: '/user/booking/[id]', params: { id: b.id } })} scale={0.98} accessibilityLabel={`Booking on ${fmtDateLong(b.at)} at ${fmtTime(b.at)}, ${STATUS[b.status][0]}`} style={{ borderRadius: radius.lg, backgroundColor: c.surface, flexDirection: 'row', gap: 16, padding: 16, alignItems: 'center' }}>
                  <View style={{ width: 64, height: 72, borderRadius: radius.md, backgroundColor: c['accent-soft'], alignItems: 'center', justifyContent: 'center' }}>
                    <T v="caption" c="accent-ink">{WD[d.getDay()]}</T>
                    <T v="headline" c="accent-ink" tabular>{d.getDate()}</T>
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <T v="title">{fmtTime(b.at)}</T>
                    <T v="bodyS" c="ink-muted" numberOfLines={1}>{[sp?.title, `${b.party} guests`, items ? `${items} pre-ordered` : '', b.occasion].filter(Boolean).join(' · ')}</T>
                    <Status size="sm" token={STATUS[b.status][1]}>{b.status === 'held' && b.deposit ? `Pay ${money(s, b.deposit.amount - b.deposit.paid)} to confirm` : STATUS[b.status][0]}</Status>
                  </View>
                  <ChevronRight size={20} color={c['ink-faint']} />
                </Press>
              )
            })}
          </View>
        </Section>
      ) : null}

      <Section title="Walking in?">
        {wait ? (
          <View style={{ alignItems: 'center', gap: 12, padding: 20, borderRadius: radius.lg, backgroundColor: c.surface }}>
            <Ring value={wait.status === 'notified' ? 1 : 1 / Math.max(pos, 1)} size={150} stroke={12}>
              {wait.status === 'notified' ? <T v="title" c="accent-ink">Ready</T> : (
                <>
                  <T v="displayM" tabular>{pos}</T>
                  <T v="caption" c="ink-muted">in line</T>
                </>
              )}
            </Ring>
            <T v="body" align="center">{wait.status === 'notified' ? `Your table${s.tables.find((t) => t.id === wait.tableId) ? `, ${s.tables.find((t) => t.id === wait.tableId)!.label},` : ''} is ready. Come to the host stand within ${s.settings.waitReadyMin} minutes.` : `About ${Math.max(0, wait.quoted - Math.floor((Date.now() - new Date(wait.joinedAt).getTime()) / 60_000))} more minutes for ${wait.party}. We send a notification when it is ready.`}</T>
            <Button size="md" variant="ghost" label="Leave the waitlist" onPress={() => { leaveWait(wait.id); toast('You left the waitlist.') }} />
          </View>
        ) : (
          <View style={{ gap: 20, paddingVertical: 24, paddingHorizontal: 8, borderRadius: radius.lg, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line }}>
            <View style={{ gap: 6, paddingHorizontal: 12 }}>
              <T v="bodyS" c="ink-muted" align="center">{waiting ? `${waiting} ${waiting === 1 ? 'party is' : 'parties are'} ahead of you.` : 'No queue right now.'} No booking needed: come in, and if every table is taken, join the line here.</T>
              <T v="bodySM" align="center" tabular>{quote ? `About ${quote} minutes for ${party} right now` : `A table for ${party} is free now`}</T>
            </View>
            <Wheel horizontal size={64} label="Party size" values={Array.from({ length: 20 }, (_, i) => i + 1)} value={party} onChange={setParty} render={(p, on) => <T v={on ? 'displayM' : 'title'} c={on ? 'ink' : 'ink-muted'} tabular style={{ height: 72, lineHeight: 72 }}>{p}</T>} />
            <View style={{ paddingHorizontal: 12, paddingBottom: 4 }}>
              <SlideAction key={party} height={64} label={`Slide to join the waitlist · ${party}`} doneLabel="You’re on the waitlist" onCommit={() => { const r = joinWait(party); toast(r.msg, { tone: r.ok ? 'success' : 'danger' }) }} />
              <T v="caption" c="ink-muted" align="center" style={{ marginTop: 8 }}>How many of you? Turn the wheel.</T>
            </View>
          </View>
        )}
      </Section>

      {s.specials.length > 0 && (
        <Section title="Coming up">
          <Carousel
            label="Events"
            items={s.specials}
            index={Math.min(event, s.specials.length - 1)}
            onIndex={setEvent}
            card={0.66}
            render={(sp, i, on) => (
              <Press onPress={() => (on ? router.push({ pathname: '/user/book', params: { special: sp.id } }) : setEvent(i))} scale={0.97} accessibilityLabel={`${sp.title}, ${fmtDateLong(sp.at)}. Book seats`} style={{ width: '100%', alignItems: 'center', gap: 10, padding: 20, borderRadius: radius.lg, backgroundColor: on ? c['surface-2'] : c.surface }}>
                <Food art={sp.art} size={140} />
                <T v="label" c="accent-ink">{fmtDateLong(sp.at)} · {fmtTime(sp.at)}</T>
                <T v="title" align="center">{sp.title}</T>
                <T v="bodyS" c="ink-muted" align="center" numberOfLines={3}>{sp.body}</T>
              </Press>
            )}
          />
        </Section>
      )}

      <Section title="Find us">
        <View style={{ gap: 12, padding: 20, borderRadius: radius.lg, backgroundColor: c.surface }}>
          <View style={{ gap: 4 }}>
            <T v="headlineS">{s.settings.restaurant}</T>
            <T v="body" c="ink-muted">{s.settings.address}</T>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: open ? c.success : c['ink-faint'] }} />
            <T v="bodySM">{open ? 'Open now' : 'Closed now'}</T>
            <T v="bodyS" c="ink-muted" tabular>· {s.settings.opensAt} to {s.settings.closesAt} every day</T>
          </View>
          <View style={{ flexDirection: 'row', gap: 20, paddingTop: 4 }}>
            <Press onPress={directions} accessibilityLabel={`Directions to ${s.settings.restaurant}`} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}>
              <T v="bodySM" style={{ textDecorationLine: 'underline' }}>Get directions</T>
              <ArrowUpRight size={16} color={c.ink} />
            </Press>
            <Press onPress={call} accessibilityLabel={`Call ${s.settings.phone}`} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}>
              <T v="bodySM" tabular style={{ textDecorationLine: 'underline' }}>{s.settings.phone}</T>
            </Press>
          </View>
        </View>
      </Section>

    </UserScreen>
  )
}
