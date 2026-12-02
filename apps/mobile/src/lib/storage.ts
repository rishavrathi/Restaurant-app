import { AppState } from 'react-native'
import { createMMKV } from 'react-native-mmkv'
import * as Device from 'expo-device'
import { configureStore, flushStore, pauseSync, startSync } from '@resto/core'

export const kv = createMMKV({ id: 'puzzles' })

let key = kv.getString('device.key')
if (!key) {
  key = `phone:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
  kv.set('device.key', key)
}

configureStore({
  storage: { getItem: (k) => kv.getString(k), setItem: (k, v) => kv.set(k, v) },
  device: `Phone · ${Device.modelName ?? 'unknown model'}`,
  deviceKey: key,
  key: 'store.v2',
  api: process.env.EXPO_PUBLIC_API_URL || undefined,
})
startSync()

AppState.addEventListener('change', (s) => {
  if (s !== 'active') flushStore()
  pauseSync(s === 'background')
})

export const prefs = {
  get: (k: string) => kv.getString(`pref.${k}`),
  set: (k: string, v: string) => kv.set(`pref.${k}`, v),
}
