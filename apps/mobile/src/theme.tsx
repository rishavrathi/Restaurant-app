import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { useStore } from '@resto/core'
import { themes, type Theme, type ThemeName, type ColorToken } from '@resto/tokens'
import { prefs } from './lib/storage'

type Ctx = { name: ThemeName; c: Theme; setName: (n: ThemeName) => void }
const ThemeCtx = createContext<Ctx | null>(null)

function withAccent(t: Theme, accent?: string): Theme {
  if (!accent || !/^#[0-9a-f]{6}$/i.test(accent)) return t
  return { ...t, accent, 'pop-rose': t['pop-rose'], focus: t.focus === t.accent ? accent : t.focus }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [name, setState] = useState<ThemeName>(() => (prefs.get('theme') === 'daylight' ? 'daylight' : 'evening'))
  const accent = useStore().settings.accent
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

export const useColor = () => {
  const { c } = useTheme()
  return (token: ColorToken) => c[token] as string
}

export type { ColorToken }
