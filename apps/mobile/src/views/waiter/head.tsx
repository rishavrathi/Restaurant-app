import { useStore } from '@resto/core'
import { Screen } from '@/components'
import { AccountButton } from '@/components/account'
import type { ReactNode } from 'react'

export function WaiterScreen({ title, children }: { title: string; children: ReactNode }) {
  const s = useStore()
  return (
    <Screen title={title} sub={s.settings.outlet} actions={<AccountButton />}>
      {children}
    </Screen>
  )
}
