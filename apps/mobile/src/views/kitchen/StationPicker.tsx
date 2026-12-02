import { touch } from '@resto/tokens'
import { Segmented } from '@/components'
import type { Station } from '@resto/core'

export function StationPicker({ stations, value, onChange }: { stations: Station[]; value: string; onChange: (id: string) => void }) {
  return <Segmented label="Station" value={value} onChange={onChange} items={stations.map((s) => ({ value: s.id, label: s.name }))} height={touch.staff} />
}
