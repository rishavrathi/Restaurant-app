import { useRef, useState } from 'react'
import { TextInput, View } from 'react-native'
import { Redirect, router } from 'expo-router'
import { Mail } from 'lucide-react-native'
import { canSignIn, signIn } from '@resto/core'
import { fonts, radius, touch, type } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Banner, BrandMark, Button, Field, Input, Pattern, Screen, T } from '@/components'
import { haptic } from '@/lib/hooks'
import { pathFor, useMe, viewsFor } from '@/lib/session'

const API = process.env.EXPO_PUBLIC_API_URL
const EMPTY = ['', '', '', '', '', '']
const mask = (email: string) => email.replace(/^(.)(.*)(@.*)$/, (_, a: string, b: string, c: string) => a + '•'.repeat(Math.min(b.length, 6)) + c)

const post = (path: string, body: object) =>
  API ? fetch(`${API}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null) : Promise.resolve(null)

export default function SignIn() {
  const { s, person, views } = useMe()
  const { c } = useTheme()
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [code, setCode] = useState(EMPTY)
  const [token, setToken] = useState('')
  const [demo, setDemo] = useState(false)
  const [busy, setBusy] = useState(false)
  const cells = useRef<(TextInput | null)[]>([])
  const signing = useRef(false)

  if (person && views.length && !signing.current) return <Redirect href="/" />

  const sendCode = async (value = email) => {
    const r = canSignIn(s, value, { staff: true })
    if (!r.ok) return setError(r.reason)
    setError('')
    setBusy(true)
    const res = await post('/api/otp/send', { email: value })
    const local = !res || res.status === 404 || res.status === 405
    const data = res && !local ? await res.json().catch(() => ({})) : {}
    setBusy(false)
    if (!local && (!res?.ok || !data.token)) return setError(data.error ?? 'The code email could not be sent. Try again in a minute.')
    setDemo(local)
    setToken(local ? '' : data.token)
    setCode(EMPTY)
    setStep('code')
    setTimeout(() => cells.current[0]?.focus(), 50)
  }

  const verify = async (digits: string[]) => {
    const value = digits.join('')
    if (value.length < 6 || busy) return
    setBusy(true)
    if (demo) {
      if (value !== '563051') {
        setBusy(false)
        return setError('That code does not match. Check the latest email, or send a new code.')
      }
    } else {
      const res = await post('/api/otp/verify', { token, code: value })
      const data = res ? await res.json().catch(() => ({})) : {}
      if (!res?.ok || data.email !== email.trim().toLowerCase()) {
        setBusy(false)
        return setError(data.error ?? 'Could not check the code. Try again.')
      }
    }
    const r = canSignIn(s, email, { staff: true })
    if (!r.ok) {
      setBusy(false)
      return setError(r.reason)
    }
    haptic.success()
    signing.current = true
    signIn(r.person.id)
    const v = viewsFor(r.person.roles)
    if (v.length === 1) router.replace(pathFor(v[0]!))
    else router.replace('/switch')
  }

  const setDigit = (i: number, raw: string) => {
    let d = raw.replace(/\D/g, '')
    if (d.length === 2 && code[i]) d = d.replace(code[i]!, '').slice(-1) || d.slice(-1)
    if (d.length > 1) {
      const next = d.slice(0, 6).split('').concat(EMPTY).slice(0, 6)
      setCode(next)
      cells.current[Math.min(d.length, 5)]?.focus()
      verify(next)
      return
    }
    const next = [...code]
    next[i] = d
    setCode(next)
    setError('')
    if (d && i < 5) cells.current[i + 1]?.focus()
    verify(next)
  }

  return (
    <Screen>
      <View style={{ borderRadius: radius.md, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, padding: 24, gap: 32, overflow: 'hidden' }}>
        <Pattern />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BrandMark name={s.settings.restaurant} />
          <T v="cardTitle">{s.settings.restaurant}</T>
        </View>
        <View style={{ gap: 8 }}>
          <T v="headline">Good evening. The floor is filling up.</T>
          <T v="body" c="ink-muted">The app opens for everyone Puzzles has invited, from the kitchen and floor staff to the admins and the owner.</T>
        </View>
      </View>

      {step === 'email' ? (
        <View style={{ gap: 24 }}>
          <View style={{ gap: 8 }}>
            <T v="headline" accessibilityRole="header">Sign in</T>
            <T v="body" c="ink-muted">We email a six-digit code. No password to remember.</T>
          </View>
          <Field label="Work email" error={error || undefined}>
            <Input
              value={email}
              onChangeText={(v) => {
                setEmail(v)
                setError('')
              }}
              invalid={!!error}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="send"
              onSubmitEditing={() => sendCode()}
              accessibilityLabel="Work email"
            />
          </Field>
          <Button block variant="primary" size="lg" label="Email me a code" loading={busy} icon={(p) => <Mail {...p} />} onPress={() => sendCode()} />
        </View>
      ) : (
        <View style={{ gap: 24 }}>
          <View style={{ gap: 8 }}>
            <T v="headline" accessibilityRole="header">Check your email</T>
            <T v="body" c="ink-muted">
              We sent a code to <T v="body">{mask(email)}</T>. It works for 10 minutes.
            </T>
          </View>
          {demo && <Banner tone="accent" body="Local preview, so no email goes out. Use 563051." />}
          <View style={{ gap: 8 }}>
            <T v="statLabel" c="ink-muted">Six-digit code</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {code.map((d, i) => (
                <TextInput
                  key={i}
                  ref={(el) => {
                    cells.current[i] = el
                  }}
                  value={d}
                  onChangeText={(v) => setDigit(i, v)}
                  onKeyPress={(e) => {
                    if (e.nativeEvent.key === 'Backspace' && !code[i] && i > 0) {
                      const next = [...code]
                      next[i - 1] = ''
                      setCode(next)
                      cells.current[i - 1]?.focus()
                    }
                  }}
                  keyboardType="number-pad"
                  maxLength={6}
                  selectTextOnFocus
                  textContentType={i === 0 ? 'oneTimeCode' : 'none'}
                  autoComplete={i === 0 ? 'one-time-code' : 'off'}
                  accessibilityLabel={`Digit ${i + 1}`}
                  selectionColor={c.accent}
                  style={{
                    flex: 1,
                    height: touch.staff,
                    textAlign: 'center',
                    color: c.ink,
                    fontFamily: fonts.medium,
                    fontSize: type.numeric.fontSize,
                    fontVariant: ['tabular-nums'],
                    backgroundColor: c['surface-2'],
                    borderRadius: radius.sm,
                    borderWidth: 1,
                    borderColor: error ? c.danger : c['line-strong'],
                    padding: 0,
                  }}
                />
              ))}
            </View>
            {error ? (
              <T v="caption" c="danger" accessibilityRole="alert">
                {error}
              </T>
            ) : null}
          </View>
          <Button block variant="primary" size="lg" label="Sign in" loading={busy} disabled={code.join('').length < 6} onPress={() => verify(code)} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Button
              variant="ghost"
              size="sm"
              label="Use a different email"
              onPress={() => {
                setStep('email')
                setError('')
              }}
            />
            <Button variant="ghost" size="sm" label="Send a new code" onPress={() => sendCode()} />
          </View>
        </View>
      )}
    </Screen>
  )
}
