import { useEffect, useState } from 'react'
import { isOwner, requestRefund, tabTotals, toPaisa, useStore } from '@resto/core'
import type { Tab } from '@resto/core'
import { Button, Field, Input, MoneyInput, Sheet, T, toast } from '@/components'
import { haptic } from '@/lib/hooks'
import { useMoney } from '@/lib/money'

export function RefundSheet({ open, onClose, t }: { open: boolean; onClose: () => void; t: Tab }) {
  const s = useStore()
  const { m, symbol } = useMoney()
  const tot = tabTotals(s, t)
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  useEffect(() => {
    if (open) {
      setAmount('')
      setReason('')
    }
  }, [open])
  const amt = toPaisa(amount || 0)
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Refund on bill #${t.billNo}`}
      sub={isOwner(s) ? 'A credit note is issued against this bill. The bill itself stays as it was.' : 'The owner approves refunds. Once approved, a credit note is issued against this bill.'}
      footer={
        <>
          <T v="caption" c="ink-muted">This action is written to the audit log.</T>
          <Button
            variant="danger"
            block
            label={isOwner(s) ? 'Issue credit note' : 'Ask to refund'}
            disabled={!(amt > 0 && amt <= tot.total) || !reason.trim()}
            onPress={() => {
              const r = requestRefund(t.id, amt, reason.trim())
              haptic.commit()
              toast(r.msg, { tone: r.ok || r.requested ? 'success' : 'danger' })
              onClose()
            }}
          />
        </>
      }
    >
      <Field label="Amount to refund" help={`Up to ${m(tot.total)}.`}>
        <MoneyInput label="Amount to refund" value={amount} onChange={setAmount} symbol={symbol} autoFocus />
      </Field>
      <Field label="Reason">
        <Input value={reason} onChangeText={setReason} placeholder="Dish sent back as too salty" accessibilityLabel="Reason" />
      </Field>
    </Sheet>
  )
}
