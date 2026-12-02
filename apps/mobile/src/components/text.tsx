import { Text, type TextProps, type TextStyle } from 'react-native'
import { type, type TypeName } from '@resto/tokens'
import { useTheme, type ColorToken } from '@/theme'

export type TProps = TextProps & { v?: TypeName; c?: ColorToken; color?: string; tabular?: boolean; align?: TextStyle['textAlign']; strike?: boolean; maxScale?: number }

export function T({ v = 'bodyS', c = 'ink', color, tabular, align, strike, maxScale, style, ...rest }: TProps) {
  const { c: theme } = useTheme()
  const s = type[v] as (typeof type)[TypeName] & { tabular?: boolean; uppercase?: boolean; letterSpacing?: number }
  return (
    <Text
      maxFontSizeMultiplier={maxScale}
      style={[
        {
          fontFamily: s.fontFamily,
          fontSize: s.fontSize,
          lineHeight: s.lineHeight,
          letterSpacing: s.letterSpacing,
          color: color ?? (theme[c] as string),
          textTransform: s.uppercase ? 'uppercase' : undefined,
          fontVariant: tabular || s.tabular ? ['tabular-nums'] : undefined,
          textAlign: align,
          textDecorationLine: strike ? 'line-through' : undefined,
        },
        style,
      ]}
      {...rest}
    />
  )
}
