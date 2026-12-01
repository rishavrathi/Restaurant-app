'use client'

import { useEffect, useState } from 'react'
import { Wallet, Lock, EyeOff } from 'lucide-react'
import { useStore, money, isOwner, openShift, closeShift, expectedCash, symbolFor } from '@/lib/store'
import { fmtTime, fmtDateLong, mins, toPaisa } from '@/lib/format'
import { PageHead, Card, Button, Status, Empty, Dialog, Field, MoneyInput, toast, tone } from '@/components/ui'

const NOTES = [1000, 500, 100, 50, 20, 10, 5, 2, 1]

export default function Cash() {
  const s = useStore()
  const owner = isOwner(s)
  const shift = s.shifts.find((x) => !x.closedAt)
  const closed = s.shifts.filter((x) => x.closedAt)
  const [float, setFloat] = useState('5000')
  const [closing, setClosing] = useState(false)
  const cashBills = shift ? s.tabs.flatMap((t) => t.payments).filter((p) => p.method === 'cash' && p.at >= shift.openedAt) : []

  return (
    <div className="a-page">
      <PageHead title="Cash shift" sub="Open the drawer with a float, take cash through the day, then count it blind at close. The owner sees any difference." />
      <div className="a-grid">
        <div className="a-span-5">
          {shift ? (
            <Card title="Shift open" sub={`Opened by ${shift.openedBy} at ${fmtTime(shift.openedAt)}, ${mins(shift.openedAt)} ago`} action={<Status c={tone.success} live>Open</Status>}>
              <dl className="a-kv">
                <dt>Opening float</dt>
                <dd>{money(s, shift.float)}</dd>
                <dt>Cash payments</dt>
                <dd>{cashBills.length}</dd>
                <dt>Expected in drawer</dt>
                <dd className="a-strong">{owner ? money(s, expectedCash(s)) : <span className="a-row-s" style={{ justifyContent: 'flex-end' }}><EyeOff aria-hidden="true" style={{ width: 14, height: 14 }} />Hidden until close</span>}</dd>
              </dl>
              <Button variant="primary" block icon={<Lock />} onClick={() => setClosing(true)}>
                Count and close shift
              </Button>
            </Card>
          ) : (
            <Card title="No shift open" sub="Cash payments are blocked until a shift is open.">
              <form
                className="a-stack"
                onSubmit={(e) => {
                  e.preventDefault()
                  openShift(toPaisa(float))
                  toast(`Shift opened with ${money(s, toPaisa(float))}.`)
                }}
              >
                <Field label="Opening float" htmlFor="float" help="Count the notes and coins in the drawer now.">
                  <MoneyInput id="float" value={float} onChange={setFloat} symbol={symbolFor(s)} required />
                </Field>
                <Button type="submit" variant="primary" icon={<Wallet />}>
                  Open shift
                </Button>
              </form>
            </Card>
          )}
        </div>
        <div className="a-span-7">
          <Card title="Past shifts" sub={owner ? 'Differences show against the expected count' : 'Your counts. The owner sees the differences.'} flush>
            {closed.length === 0 ? (
              <Empty title="No closed shifts yet." />
            ) : (
              <div className="a-table-wrap" style={{ maxHeight: 520 }}>
                <table className="a-table">
                  <thead>
                    <tr>
                      <th>Day</th>
                      <th>Closed by</th>
                      <th className="is-num">Counted</th>
                      {owner && <th className="is-num">Difference</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {closed.map((x) => {
                      const d = (x.counted ?? 0) - (x.expected ?? 0)
                      return (
                        <tr key={x.id}>
                          <td>
                            <div className="a-cell-main">
                              <strong>{fmtDateLong(x.openedAt)}</strong>
                              <span>
                                {fmtTime(x.openedAt)} to {fmtTime(x.closedAt!)}
                                {x.note ? ` · ${x.note}` : ''}
                              </span>
                            </div>
                          </td>
                          <td>{x.closedBy}</td>
                          <td className="is-num">{money(s, x.counted ?? 0)}</td>
                          {owner && <td className={`is-num a-strong ${d < 0 ? 'a-danger' : d > 0 ? 'a-accent' : 'a-success'}`}>{d === 0 ? 'Exact' : `${d > 0 ? '+' : ''}${money(s, d)}`}</td>}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </div>
      <CloseShift open={closing} onClose={() => setClosing(false)} />
    </div>
  )
}

function CloseShift({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore()
  const owner = isOwner(s)
  const [counts, setCounts] = useState<Record<number, string>>({})
  const [note, setNote] = useState('')
  useEffect(() => {
    if (open) {
      setCounts({})
      setNote('')
    }
  }, [open])
  const total = NOTES.reduce((a, n) => a + n * 100 * (Number(counts[n]) || 0), 0)
  return (
    <Dialog
      open={open}
      onClose={onClose}
      wide
      title="Count the drawer"
      sub={owner ? 'Count each note. The expected amount shows after you close.' : 'Count each note. The expected amount stays hidden so the count is honest.'}
      onSubmit={() => {
        const diff = closeShift(total, note || undefined)
        toast(owner ? (diff === 0 ? 'Shift closed. The count matched.' : `Shift closed ${money(s, Math.abs(diff))} ${diff < 0 ? 'short' : 'over'}.`) : 'Shift closed. The owner has the count.', { tone: owner && diff < 0 ? 'danger' : 'success' })
        onClose()
      }}
      footer={
        <>
          <span className="a-grow a-strong" style={{ color: 'var(--ink)', fontSize: 16 }}>
            Counted {money(s, total)}
          </span>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={total === 0}>
            Close shift
          </Button>
        </>
      }
    >
      <div className="a-form a-form-3">
        {NOTES.map((n) => (
          <Field key={n} label={`${symbolFor(s)} ${n} × `} htmlFor={`n-${n}`}>
            <input id={`n-${n}`} className="a-input a-num" type="number" min={0} inputMode="numeric" value={counts[n] ?? ''} onChange={(e) => setCounts({ ...counts, [n]: e.target.value })} placeholder="0" />
          </Field>
        ))}
      </div>
      <Field label="Note" htmlFor="close-note" help="Optional. Anything the owner should know about the count.">
        <input id="close-note" className="a-input" value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
    </Dialog>
  )
}
