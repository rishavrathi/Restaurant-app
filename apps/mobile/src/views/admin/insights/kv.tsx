import type { ReactNode } from 'react'
import { View } from 'react-native'
import { T } from '@/components/text'

export function Kv({ label, value, c = 'ink', strong }: { label: string; value: ReactNode; c?: 'ink' | 'ink-muted' | 'danger' | 'success'; strong?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, minHeight: 32 }}>
      <T v="bodyS" c="ink-muted">{label}</T>
      <T v={strong ? 'numeric' : 'bodySM'} c={c} tabular>{value}</T>
    </View>
  )
}
