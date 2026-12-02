import { useEffect } from 'react'
import { View } from 'react-native'
import { fmtDate, markOffersSeen, money, type Offer } from '@resto/core'
import { radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Empty, Section, T } from '@/components'
import { useUser } from '@/lib/session'
import { UserScreen } from '@/views/user/head'

const SOURCE: Record<Offer['source'], string> = { reward: 'Reward', campaign: 'Offer', gift: 'Gift', birthday: 'Birthday', welcome: 'Welcome' }

export default function Offers() {
  const { s, user } = useUser()
  useEffect(() => {
    markOffersSeen()
  }, [])
  if (!user) return null
  const now = new Date().toISOString()
  const live = user.offers.filter((o) => !o.usedAt && o.expiresAt > now)
  const old = user.offers.filter((o) => o.usedAt || o.expiresAt <= now)
  const value = (o: Offer) => (o.kind === 'percent' ? `${o.value / 100}% off` : o.kind === 'flat' ? `${money(s, o.value)} off` : s.menu.find((m) => m.id === o.itemId)?.name ?? 'Free item')
  return (
    <UserScreen back title="Offers" sub="Show the code when you pay, at the table or the counter.">
      {live.length ? live.map((o) => <OfferCard key={o.id} offer={o} tag={SOURCE[o.source]} value={value(o)} />) : <Empty art="ticket" title="No offers right now" body="Rewards you redeem, gifts and offers from Puzzles show up here." />}
      {old.length > 0 && (
        <Section title="Used or expired">
          {old.map((o) => <OfferCard key={o.id} offer={o} tag={SOURCE[o.source]} value={value(o)} dim />)}
        </Section>
      )}
    </UserScreen>
  )
}

function OfferCard({ offer, tag, value, dim }: { offer: Offer; tag: string; value: string; dim?: boolean }) {
  const { c } = useTheme()
  return (
    <View style={{ borderRadius: radius.md, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, overflow: 'hidden', opacity: dim ? 0.5 : 1 }}>
      <View style={{ padding: 20, gap: 6 }}>
        <T v="label" c="accent-ink">{tag} · {value}</T>
        <T v="title">{offer.title}</T>
        <T v="bodyS" c="ink-muted">{offer.body}</T>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, borderTopWidth: 1, borderTopColor: c.line, borderStyle: 'dashed', backgroundColor: c['surface-2'] }}>
        <T v="numeric" style={{ letterSpacing: 2 }} selectable>{offer.code}</T>
        <T v="caption" c="ink-muted">{offer.usedAt ? `Used ${fmtDate(offer.usedAt)}` : `Until ${fmtDate(offer.expiresAt)}`}</T>
      </View>
    </View>
  )
}
