import { useEffect } from 'react'
import { View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake'
import { nextReward, tierOf } from '@resto/core'
import { fonts, radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { BrandMark, Screen, T } from '@/components'
import { useUser } from '@/lib/session'
import { useLayout } from '@/lib/hooks'

export default function MemberCard() {
  const { s, user } = useUser()
  const { c } = useTheme()
  const { width, gutter } = useLayout()
  useEffect(() => {
    activateKeepAwakeAsync('member-card').catch(() => {})
    return () => {
      deactivateKeepAwake('member-card')
    }
  }, [])
  if (!user) return null
  const reward = nextReward(s, user)
  const { tier } = tierOf(s, user)
  const p = Math.min(1, user.points / Math.max(reward.points, 1))
  const qr = Math.min(240, width - gutter * 2 - 96)
  return (
    <Screen back title="Member QR" sub="Show this when you pay. Staff scan it to add points or apply a reward.">
      <View style={{ borderRadius: radius.lg, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, overflow: 'hidden' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 20 }}>
          <BrandMark size={30} />
          <View style={{ flex: 1 }}>
            <T v="cardTitle" numberOfLines={1}>{user.name}</T>
            <T v="caption" c="ink-muted">@{user.username}</T>
          </View>
          <View style={{ height: 28, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: c['surface-2'], borderWidth: 1, borderColor: c.line, justifyContent: 'center' }}>
            <T v="caption" style={{ fontFamily: fonts.medium }}>{tier.name}</T>
          </View>
        </View>
        <View style={{ alignItems: 'center', paddingVertical: 8 }}>
          <View style={{ padding: 18, borderRadius: radius.md, backgroundColor: '#ffffff' }} accessible accessibilityRole="image" accessibilityLabel={`Member QR code for ${user.name}`}>
            <QRCode value={`puzzles:member:${user.id}`} size={qr} color="#000000" backgroundColor="#ffffff" ecl="M" />
          </View>
        </View>
        <View style={{ padding: 20, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
              <T v="title" tabular>{user.points}</T>
              <T v="caption" c="ink-muted">points</T>
            </View>
            <T v="caption" c="ink-muted" numberOfLines={1}>{reward.points - user.points > 0 ? `${reward.points - user.points} to ${reward.name.toLowerCase()}` : `${reward.name} is ready`}</T>
          </View>
          <View style={{ height: 3, borderRadius: 2, backgroundColor: c['surface-3'], overflow: 'hidden' }}>
            <View style={{ width: `${p * 100}%`, height: '100%', backgroundColor: c.accent }} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, borderTopWidth: 1, borderTopColor: c.line, borderStyle: 'dashed' }}>
          <T v="caption" c="ink-muted">Referral code</T>
          <T v="numeric" selectable style={{ letterSpacing: 3 }}>{user.referralCode}</T>
        </View>
      </View>
    </Screen>
  )
}
