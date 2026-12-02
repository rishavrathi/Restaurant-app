import { useEffect, useState } from 'react'
import { ActivityIndicator, Linking, View } from 'react-native'
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated'
import QRCode from 'react-native-qrcode-svg'
import { cancelIntent, createIntent, money, payIntent, useStore, type IntentPurpose } from '@resto/core'
import { radius } from '@resto/tokens'
import { Check, X } from '@/components/icons'
import { Banner, Button, Field, Input, Segmented, Sheet, T } from '@/components'
import { useTheme } from '@/theme'
import { haptic } from '@/lib/hooks'

const BANK = `${process.env.EXPO_PUBLIC_API_URL ?? ''}/guest/pay`
const groups = (v: string) => v.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim()

export function PaySheet({ open, onClose, purpose, refId, title, amount, tip = 0, onPaid }: { open: boolean; onClose: () => void; purpose: IntentPurpose; refId: string; title: string; amount?: number; tip?: number; onPaid?: () => void }) {
  const s = useStore()
  const { c } = useTheme()
  const [id, setId] = useState<string>()
  const [err, setErr] = useState('')
  const [method, setMethod] = useState<'upi' | 'card'>('upi')
  const [card, setCard] = useState('')
  const [otp, setOtp] = useState<string>()
  const [cardErr, setCardErr] = useState('')
  const it = s.intents.find((x) => x.id === id)

  const start = () => {
    setErr('')
    setCard('')
    setOtp(undefined)
    setCardErr('')
    const r = createIntent(purpose, refId, { amount, tip })
    if (!r.ok) return setErr(r.msg)
    setId(r.id)
  }

  useEffect(() => {
    if (open) start()
    else setId(undefined)
  }, [open])

  useEffect(() => {
    if (it?.status === 'succeeded') {
      haptic.add()
      onPaid?.()
    }
  }, [it?.status])

  const close = () => {
    if (it?.status === 'pending') cancelIntent(it.id)
    onClose()
  }

  const payCard = () => {
    if (!it) return
    const r = payIntent(it.id, 'card', { number: card, otp })
    if (r.ok) return setCardErr('')
    if (r.otp && otp === undefined) setOtp('')
    setCardErr(r.msg)
  }

  const total = it ? it.amount + it.tip : (amount ?? 0) + tip
  const status = it?.status
  const lost = !!id && !it
  let body
  let footer
  if (err || lost) {
    body = <Banner tone="danger" body={err || 'Puzzles could not start this payment. Try again.'} />
    footer = <Button block variant="primary" label="Try again" onPress={start} />
  } else if (!it) {
    body = <ActivityIndicator color={c.accent} style={{ marginVertical: 48 }} />
  } else if (status === 'succeeded') {
    body = (
      <Animated.View entering={FadeIn.duration(200)} style={{ alignItems: 'center', gap: 14, paddingVertical: 16 }}>
        <Animated.View entering={ZoomIn.springify().damping(14).stiffness(180)} style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: c.success, alignItems: 'center', justifyContent: 'center' }}>
          <Check size={44} color={c.canvas} strokeWidth={3} />
        </Animated.View>
        <T v="title" align="center">{money(s, total)} paid</T>
        <T v="bodyS" c="ink-muted" align="center" tabular>
          {it.method === 'card' ? `${it.card?.brand} ending ${it.card?.last4}` : 'UPI'} · Ref {it.id.slice(-6).toUpperCase()}
        </T>
      </Animated.View>
    )
    footer = <Button block variant="primary" label="Done" onPress={onClose} />
  } else if (status === 'processing') {
    body = (
      <View style={{ alignItems: 'center', gap: 14, paddingVertical: 32 }}>
        <ActivityIndicator size="large" color={c.accent} />
        <T v="bodySM" align="center">Confirming with the bank</T>
        <T v="caption" c="ink-muted" align="center">This takes a couple of seconds. Keep this open.</T>
      </View>
    )
  } else if (status === 'failed' || status === 'expired' || status === 'cancelled') {
    body = (
      <View style={{ alignItems: 'center', gap: 14, paddingVertical: 16 }}>
        <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: c['danger-soft'], alignItems: 'center', justifyContent: 'center' }}>
          <X size={36} color={c.danger} strokeWidth={2.5} />
        </View>
        <T v="title" align="center">{status === 'failed' ? 'Payment did not go through' : 'Payment timed out'}</T>
        <T v="bodyS" c="ink-muted" align="center">{it.failure ?? 'Nothing was charged. Start again when you are ready.'}</T>
      </View>
    )
    footer = <Button block variant="primary" label="Try again" onPress={start} />
  } else {
    const url = `${BANK}?i=${it.id}`
    body = (
      <>
        <Segmented block label="Pay with" value={method} onChange={setMethod} items={[{ value: 'upi', label: 'UPI QR' }, { value: 'card', label: 'Card' }]} />
        {method === 'upi' ? (
          <View style={{ alignItems: 'center', gap: 14 }}>
            <View style={{ padding: 16, borderRadius: radius.md, backgroundColor: '#ffffff' }}>
              <QRCode value={url} size={196} color="#000000" backgroundColor="#ffffff" ecl="M" />
            </View>
            <T v="bodyS" c="ink-muted" align="center">Scan with another phone, or open the bank here. This is a demo bank, so no real money moves.</T>
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            <Field label="Card number" error={cardErr || undefined} help="Demo cards: 4242 4242 4242 4242 pays, 4000 0000 0000 0002 is declined, 4000 0000 0000 3220 asks for a code.">
              <Input value={card} onChangeText={(v) => { setCard(groups(v)); setCardErr('') }} invalid={!!cardErr} keyboardType="number-pad" placeholder="4242 4242 4242 4242" autoComplete="cc-number" textContentType="creditCardNumber" accessibilityLabel="Card number" />
            </Field>
            {otp !== undefined && (
              <Field label="Code from your bank" help="The demo code is 123456.">
                <Input value={otp} onChangeText={(v) => setOtp(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" autoFocus textContentType="oneTimeCode" autoComplete="one-time-code" accessibilityLabel="Bank code" />
              </Field>
            )}
          </View>
        )}
      </>
    )
    footer = method === 'upi' ? <Button block variant="primary" label="Open bank app" onPress={() => Linking.openURL(url).catch(() => {})} /> : <Button block variant="primary" label={`Pay ${money(s, total)}`} disabled={card.replace(/\D/g, '').length < 13 || (otp !== undefined && otp.length < 6)} onPress={payCard} />
  }

  return (
    <Sheet open={open} onClose={close} title={title} sub={`${money(s, total)}${tip ? `, with ${money(s, tip)} tip` : ''}`} footer={footer}>
      {body}
    </Sheet>
  )
}
