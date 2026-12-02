import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { useStore } from '@resto/core'
import { themes, type Theme, type ThemeName, type ColorToken } from '@resto/tokens'
import { prefs } from './lib/storage'
import { mix, onColor } from './lib/hooks'

type Ctx = { name: ThemeName; c: Theme; setName: (n: ThemeName) => void }
const ThemeCtx = createContext<Ctx | null>(null)

function withAccent(t: Theme, accent?: string): Theme {
  if (!accent || !/^#[0-9a-f]{6}$/i.test(accent)) return t
  const dark = t['status-bar'] === 'light'
  return {
    ...t,
    accent,
    'accent-soft': mix(accent, t.surface, dark ? 0.16 : 0.12),
    'accent-ink': mix(accent, t.ink, dark ? 0.82 : 0.72),
    'on-accent': onColor(accent),
    focus: t.focus === t.accent ? accent : t.focus,
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [name, setState] = useState<ThemeName>(() => (prefs.get('theme') === 'evening' ? 'evening' : 'daylight'))
  const accent = useStore((s) => s.settings.accent)
  const value = useMemo<Ctx>(
    () => ({
      name,
      c: withAccent(themes[name], accent),
      setName: (n) => {
        prefs.set('theme', n)
        setState(n)
      },
    }),
    [name, accent],
  )
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>
}

export function ThemeScope({ name, children }: { name: ThemeName; children: ReactNode }) {
  const parent = useTheme()
  const value = useMemo<Ctx>(() => ({ ...parent, name, c: themes[name] }), [parent, name])
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>
}

export function useTheme() {
  const v = useContext(ThemeCtx)
  if (!v) throw new Error('ThemeProvider is missing')
  return v
}

export type { ColorToken }
