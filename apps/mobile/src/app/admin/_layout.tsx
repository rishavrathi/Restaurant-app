import { Redirect, Stack } from 'expo-router'
import { useTheme } from '@/theme'
import { useMe } from '@/lib/session'

export default function AdminLayout() {
  const { c } = useTheme()
  const { person, views } = useMe()
  if (!person || !views.includes('admin')) return <Redirect href="/" />
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.canvas } }} />
}
