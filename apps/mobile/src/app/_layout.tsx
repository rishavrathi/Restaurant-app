import { themes } from '@resto/tokens'
import '@/lib/storage'
import { useEffect } from 'react'
import { View } from 'react-native'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import * as SystemUI from 'expo-system-ui'
import { useFonts } from 'expo-font'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { ThemeProvider, useTheme } from '@/theme'
import { Grain, ToastHost } from '@/components'
import { useNotifications } from '@/lib/notify'

function Shell() {
  const { c } = useTheme()
  useNotifications()
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.canvas).catch(() => {})
  }, [c.canvas])
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <StatusBar style={c['status-bar']} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.canvas }, animation: 'slide_from_right' }} />
      <Grain />
      <ToastHost />
    </View>
  )
}

export default function RootLayout() {
  const [loaded] = useFonts({
    'HafferXH-Regular': require('../../assets/fonts/HafferXH-Regular.ttf'),
    'HafferXH-Medium': require('../../assets/fonts/HafferXH-Medium.ttf'),
    SeasonMix: require('../../assets/fonts/SeasonMix.ttf'),
  })
  if (!loaded) return <View style={{ flex: 1, backgroundColor: themes.evening.canvas }} />
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <Shell />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
