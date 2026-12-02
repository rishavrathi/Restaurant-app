'use client'

import { configureStore, flushStore, pauseSync, startSync } from '@resto/core'

if (typeof window !== 'undefined') {
  let key = ''
  try {
    key = localStorage.getItem('puzzles-device') ?? ''
    if (!key) {
      key = `web:${crypto.randomUUID()}`
      localStorage.setItem('puzzles-device', key)
    }
  } catch {}
  configureStore({
    storage: {
      getItem: (k) => {
        try {
          return localStorage.getItem(k)
        } catch {
          return null
        }
      },
      setItem: (k, v) => {
        try {
          localStorage.setItem(k, v)
        } catch {}
      },
    },
    device: 'Web · guest page',
    deviceKey: key || undefined,
    key: 'guest.store.v2',
    api: process.env.NEXT_PUBLIC_API_URL ?? '',
  })
  startSync()
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flushStore()
    pauseSync(false)
  })
  window.addEventListener('pagehide', flushStore)
}

export function Sync() {
  return null
}
