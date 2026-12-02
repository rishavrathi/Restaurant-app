import { createMMKV } from 'react-native-mmkv'
import * as Device from 'expo-device'
import { configureStore } from '@resto/core'

export const kv = createMMKV({ id: 'puzzles' })

configureStore({
  storage: { getItem: (k) => kv.getString(k), setItem: (k, v) => kv.set(k, v) },
  device: `Phone · ${Device.modelName ?? 'unknown model'}`,
})

export const prefs = {
  get: (k: string) => kv.getString(`pref.${k}`),
  set: (k: string, v: string) => kv.set(`pref.${k}`, v),
}
