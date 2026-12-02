import { View } from 'react-native'
import { T } from '@/components/text'
import { Kv } from './kv'

export function Profit({ lines, left, leftText, m, foot }: { lines: { label: string; value: number }[]; left: number; leftText: string; m: (n: number) => string; foot: string }) {
  return (
    <View style={{ gap: 4 }}>
      {lines.map((l) => (
        <Kv key={l.label} label={l.label} value={l.label === 'Sales' ? m(l.value) : `−${m(l.value)}`} />
      ))}
      <Kv label="What's left" value={leftText} c={left < 0 ? 'danger' : 'success'} strong />
      <T v="bodyS" c="ink-muted" style={{ paddingTop: 8 }}>{foot}</T>
    </View>
  )
}
