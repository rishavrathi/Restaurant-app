const evening = {
  canvas: '#0d0d0e',
  surface: '#141415',
  'surface-2': '#1b1b1d',
  'surface-3': '#242427',
  line: '#222225',
  'line-strong': '#34343a',
  ink: '#f4f4f5',
  'ink-muted': '#a1a1a8',
  'ink-faint': '#67676e',
  accent: '#f2a7b8',
  'accent-ink': '#f6bccb',
  'accent-soft': '#2b1b20',
  'on-accent': '#2a0f17',
  'pop-butter': '#e7c87e',
  'pop-mint': '#8fd5b5',
  'pop-sky': '#9ec4f2',
  'pop-lilac': '#bbaaf0',
  'pop-rose': '#f2a7b8',
  'on-pop': '#141415',
  'chart-1': '#e8e8ea',
  'chart-2': '#8b8b92',
  'chart-3': '#4b4b51',
  'chart-4': '#2a2a2e',
  'status-free': '#8fd5b5',
  'status-reserved': '#67676e',
  'status-seated': '#9ec4f2',
  'status-ordered': '#e7c87e',
  'status-bill': '#f2a7b8',
  'status-cleaning': '#bbaaf0',
  success: '#6fd3a1',
  danger: '#f2777f',
  'danger-soft': '#2c1617',
  'age-fresh': '#8fd5b5',
  'age-warn': '#e7c87e',
  'age-late': '#f2777f',
  metallic: '#e7c87e',
  focus: '#f2a7b8',
  'shadow-2': 'inset 0 0 0 1px #2c2c30, 0 1px 2px #00000040, 0 16px 32px -20px #00000099',
  'focus-ring': '0 0 0 2px #0d0d0e, 0 0 0 4px #f2a7b8',
  'grain-opacity': 0.07,
  'pattern-opacity': 0.02,
  'status-bar': 'light' as 'light' | 'dark',
}

export type Theme = typeof evening
export type ColorToken = { [K in keyof Theme]: Theme[K] extends string ? K : never }[keyof Theme]

const daylight: Theme = {
  canvas: '#f7f7f6',
  surface: '#ffffff',
  'surface-2': '#f2f2f1',
  'surface-3': '#e8e8e6',
  line: '#e9e9e7',
  'line-strong': '#d4d4d1',
  ink: '#18181b',
  'ink-muted': '#62626a',
  'ink-faint': '#a0a0a8',
  accent: '#df5f7f',
  'accent-ink': '#b23c5c',
  'accent-soft': '#fde9ee',
  'on-accent': '#ffffff',
  'pop-butter': '#d9a62a',
  'pop-mint': '#2f9e72',
  'pop-sky': '#3f7fd6',
  'pop-lilac': '#7c66d8',
  'pop-rose': '#df5f7f',
  'on-pop': '#ffffff',
  'chart-1': '#18181b',
  'chart-2': '#74747c',
  'chart-3': '#b9b9bf',
  'chart-4': '#e3e3e6',
  'status-free': '#2f9e72',
  'status-reserved': '#a0a0a8',
  'status-seated': '#3f7fd6',
  'status-ordered': '#d9a62a',
  'status-bill': '#df5f7f',
  'status-cleaning': '#7c66d8',
  success: '#17895a',
  danger: '#d6363f',
  'danger-soft': '#fdeaea',
  'age-fresh': '#2f9e72',
  'age-warn': '#d9a62a',
  'age-late': '#d6363f',
  metallic: '#a7813f',
  focus: '#18181b',
  'shadow-2': 'inset 0 0 0 1px #e9e9e7, 0 1px 2px #18181b0a, 0 16px 32px -20px #18181b2e',
  'focus-ring': '0 0 0 2px #f7f7f6, 0 0 0 4px #18181b',
  'grain-opacity': 0.09,
  'pattern-opacity': 0.02,
  'status-bar': 'dark',
}

export const themes = { evening, daylight }
export type ThemeName = keyof typeof themes

export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48, 16: 64 } as const
export const radius = { xs: 8, sm: 14, md: 22, lg: 32, xl: 48, pill: 999 } as const
export const touch = { guest: 44, admin: 48, staff: 56, kitchen: 72 } as const
export const duration = { tap: 140, quick: 200, base: 320, slow: 560, story: 1000, countUp: 1600, toast: 3800 } as const
export const ease = {
  out: [0.22, 1, 0.36, 1],
  in: [0.55, 0, 1, 0.45],
  io: [0.65, 0, 0.35, 1],
} as const
export const spring = {
  default: { damping: 14, stiffness: 180, mass: 1 },
  settle: { damping: 18, stiffness: 220, mass: 1 },
} as const
export const pressScale = 0.97

export const fonts = {
  regular: 'HafferXH-Regular',
  medium: 'HafferXH-Medium',
  serif: 'SeasonMix',
  display: 'HafferXH-Medium',
} as const

type TypeStyle = { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing?: number; tabular?: boolean; uppercase?: boolean }

export const type = {
  headline: { fontFamily: fonts.serif, fontSize: 34, lineHeight: 40, letterSpacing: -0.34 },
  headlineS: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 34, letterSpacing: -0.28 },
  displayL: { fontFamily: fonts.display, fontSize: 60, lineHeight: 60, letterSpacing: -1.5, tabular: true },
  displayM: { fontFamily: fonts.display, fontSize: 36, lineHeight: 40, letterSpacing: -0.9, tabular: true },
  tableNum: { fontFamily: fonts.display, fontSize: 40, lineHeight: 40, letterSpacing: -0.8, tabular: true },
  titleL: { fontFamily: fonts.medium, fontSize: 30, lineHeight: 36, letterSpacing: -0.75 },
  title: { fontFamily: fonts.medium, fontSize: 20, lineHeight: 26, letterSpacing: -0.3 },
  cardTitle: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 24 },
  statLabel: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  statValue: { fontFamily: fonts.medium, fontSize: 30, lineHeight: 36, tabular: true },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 25 },
  bodyS: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  bodySM: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, letterSpacing: 0.72, uppercase: true },
  numeric: { fontFamily: fonts.medium, fontSize: 17, lineHeight: 22, tabular: true },
  button: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 20, letterSpacing: -0.16 },
  kitchen: { fontFamily: fonts.medium, fontSize: 26, lineHeight: 32 },
  kitchenCount: { fontFamily: fonts.medium, fontSize: 30, lineHeight: 36, tabular: true },
} satisfies Record<string, TypeStyle>

export type TypeName = keyof typeof type

export const layout = {
  gutter: 16,
  gutterWide: 20,
  wideFrom: 390,
  narrowUnder: 360,
  cardPadding: 20,
  cardPaddingTablet: 24,
  section: 32,
  tabletFrom: 720,
} as const

export const tint = (hex: string, alpha: number) => hex + Math.round(alpha * 255).toString(16).padStart(2, '0')

export const size = { micro: 10, xs: 11, sm: 12, chip: 12.5, md: 15, base: 16 } as const
