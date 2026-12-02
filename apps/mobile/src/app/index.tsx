import { Redirect } from 'expo-router'
import { useReady } from '@resto/core'
import { prefs } from '@/lib/storage'
import { pathFor, useMe, useUser } from '@/lib/session'

export default function Index() {
  const { s, person, views, view } = useMe()
  const { user } = useUser()
  const ready = useReady()
  if (person && views.length) return <Redirect href={view ? pathFor(view) : '/switch'} />
  if (user) return <Redirect href={user.onboarded ? '/user' : '/onboarding'} />
  if (s.apiToken && !ready) return null
  if (!prefs.get('welcomed')) return <Redirect href="/welcome" />
  return <Redirect href="/sign-in" />
}
