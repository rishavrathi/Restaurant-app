import { View } from 'react-native'
import type { Art as ArtName, MenuItem } from '@resto/core'
import { useTheme } from '@/theme'
import { Art } from '@/components'
import { mix } from '@/lib/hooks'

export function Thumb({ art, tint, size = 44 }: { art: ArtName; tint: MenuItem['tint']; size?: number }) {
  const { c } = useTheme()
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: mix(c[`pop-${tint}`] as string, c['surface-2'], 0.14) }}>
      <Art name={art} size={size - 12} />
    </View>
  )
}
