import { Redirect, Stack } from 'expo-router'
import { useKeepAwake } from 'expo-keep-awake'
import { useTheme } from '@/theme'
import { useMe } from '@/lib/session'

export default function KitchenLayout() {
  const { c } = useTheme()
  const { person, views } = useMe()
  useKeepAwake()
  if (!person || !views.includes('kitchen')) return <Redirect href="/" />
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.canvas } }} />
}
