import { Redirect } from 'expo-router'
import { pathFor, useMe } from '@/lib/session'

export default function Index() {
  const { person, views, view } = useMe()
  if (!person || !views.length) return <Redirect href="/sign-in" />
  if (!view) return <Redirect href="/switch" />
  return <Redirect href={pathFor(view)} />
}
