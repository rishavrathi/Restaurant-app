'use client'

import { useEffect, useMemo, useState } from 'react'
import { Plus, Search, Trash2, Banknote, CircleAlert, CalendarClock, CalendarCheck, CheckCheck } from 'lucide-react'
import { useStore, money, paidOf, dueStatus, addPayable, payPayable, deletePayable, symbolFor, methodLabel, type DueStatus } from '@resto/core'
import { downloadCsv } from '@/lib/csv'
import { fmtDate, dueText, daysFrom, toPaisa, toRupees } from '@resto/core'
import { PageHead, Button, Status, Empty, Dialog, Field, Tabs, MoneyInput, Stat, ConfirmDialog, toast, tone } from '@/components/ui'
import { useQueryFlag, CATS } from '@/components/bits'
import type { Payable, PayableCategory } from '@resto/core'

const ST: Record<DueStatus, [string, string]> = { open: ['Open', tone.sky], partly_paid: ['Part paid', tone.butter], overdue: ['Overdue', tone.danger], paid: ['Paid', tone.success] }

export default function Payables() {
  const s = useStore()
  const [view, setView] = useState<'due' | 'paid' | 'all'>('due')
  const [cat, setCat] = useState<'all' | PayableCategory>('all')
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [paying, setPaying] = useState<Payable | null>(null)
  const [removing, setRemoving] = useState<Payable | null>(null)
  const [flag] = useQueryFlag('new')
  useEffect(() => {
    if (flag) setAdding(true)
  }, [flag])

  const rows = useMemo(() => s.payables.map((p) => ({ p, paid: paidOf(p), st: dueStatus(p.amount, paidOf(p), p.dueAt) })), [s.payables])
  const left = (x: (typeof rows)[number]) => x.p.amount - x.paid
  const overdue = rows.filter((x) => x.st === 'overdue')
  const week = rows.filter((x) => x.st !== 'paid' && x.st !== 'overdue' && daysFrom(x.p.dueAt) <= 7)
  const later = rows.filter((x) => x.st !== 'paid' && x.st !== 'overdue' && daysFrom(x.p.dueAt) > 7)
  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)
  const paidMonth = s.payables.flatMap((p) => p.payments).filter((x) => new Date(x.at) >= monthStart).reduce((a, x) => a + x.amount, 0)

  const list = rows
    .filter((x) => (view === 'due' ? x.st !== 'paid' : view === 'paid' ? x.st === 'paid' : true))
    .filter((x) => cat === 'all' || x.p.category === cat)
    .filter((x) => !q || `${x.p.vendor} ${x.p.description}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.p.dueAt.localeCompare(b.p.dueAt))
  const sum = (l: typeof rows) => money(s, l.reduce((a, x) => a + left(x), 0))

  return (
    <div className="a-page">
      <PageHead
        title="To pay"
        sub="Rent, utilities, salaries, supplier bills and every other expense, with due dates. Admins get an email before each one falls due."
        actions={
          <>
            <Button variant="ghost" onClick={() => downloadCsv('payables.csv', [['Vendor', 'Category', 'Description', 'Due', 'Amount', 'Paid', 'Status'], ...rows.map((x) => [x.p.vendor, CATS[x.p.category], x.p.description, x.p.dueAt.slice(0, 10), x.p.amount / 100, x.paid / 100, ST[x.st][0]])])}>
              Export CSV
            </Button>
            <Button variant="primary" icon={<Plus />} onClick={() => setAdding(true)}>
              Add a bill
            </Button>
          </>
        }
      />
      <div className="a-grid">
        <div className="a-span-3">
          <Stat label="Overdue" value={<span className={overdue.length ? 'a-danger' : ''}>{sum(overdue)}</span>} icon={<CircleAlert />} foot={<span>{overdue.length} bills past their due date</span>} />
        </div>
        <div className="a-span-3">
          <Stat label="Due in 7 days" value={sum(week)} icon={<CalendarClock />} foot={<span>{week.length} bills</span>} />
        </div>
        <div className="a-span-3">
          <Stat label="Due later" value={sum(later)} icon={<CalendarCheck />} foot={<span>{later.length} bills</span>} />
        </div>
        <div className="a-span-3">
          <Stat label="Paid this month" value={money(s, paidMonth)} icon={<CheckCheck />} foot={<span>Across every category</span>} />
        </div>
      </div>

      <div className="a-toolbar">
        <Tabs label="Payables" value={view} onChange={setView} items={[{ value: 'due', label: 'To pay', count: rows.filter((x) => x.st !== 'paid').length }, { value: 'paid', label: 'Paid', count: rows.filter((x) => x.st === 'paid').length }, { value: 'all', label: 'All' }]} />
        <div className="a-grow" />
        <select className="a-select" value={cat} onChange={(e) => setCat(e.target.value as typeof cat)} aria-label="Category">
          <option value="all">All categories</option>
          {Object.entries(CATS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <div className="a-search">
          <Search aria-hidden="true" />
          <input className="a-input" placeholder="Search vendor or bill" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search payables" />
        </div>
      </div>

      <div className="a-card is-flush">
        {list.length === 0 ? (
          <Empty icon={<CheckCheck />} title={view === 'due' ? 'Nothing left to pay.' : 'No bills match.'} body="Supplier bills arrive here when stock is received. Add rent, utilities and other expenses yourself." />
        ) : (
          <div className="a-table-wrap">
            <table className="a-table">
              <thead>
                <tr>
                  <th>Vendor</th>
                  <th>Category</th>
                  <th>Due</th>
                  <th className="is-num">Amount</th>
                  <th className="is-num">Left</th>
                  <th>Status</th>
                  <th className="is-actions"><span className="a-sr">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {list.map((x) => (
                  <tr key={x.p.id}>
                    <td>
                      <div className="a-cell-main">
                        <strong>{x.p.vendor}</strong>
                        <span>{x.p.description}</span>
                      </div>
                    </td>
                    <td>
                      <span className="m-pill">{CATS[x.p.category]}</span>
                    </td>
                    <td>
                      <div className="a-cell-main">
                        <span className={x.st === 'overdue' ? 'a-danger' : ''} style={{ fontSize: 14 }}>{x.st === 'paid' ? `Paid ${fmtDate(x.p.payments[x.p.payments.length - 1]?.at ?? x.p.dueAt)}` : dueText(x.p.dueAt)}</span>
                        <span>{fmtDate(x.p.dueAt)}</span>
                      </div>
                    </td>
                    <td className="is-num">{money(s, x.p.amount)}</td>
                    <td className="is-num a-strong">{x.st === 'paid' ? '—' : money(s, left(x))}</td>
                    <td>
                      <Status c={ST[x.st][1]}>{ST[x.st][0]}</Status>
                    </td>
                    <td className="is-actions">
                      {x.st !== 'paid' && (
                        <Button size="xs" icon={<Banknote />} onClick={() => setPaying(x.p)}>
                          Pay
                        </Button>
                      )}
                      {x.paid === 0 && <Button size="xs" variant="ghost" icon={<Trash2 />} aria-label={`Remove ${x.p.vendor} bill`} onClick={() => setRemoving(x.p)} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AddPayable open={adding} onClose={() => setAdding(false)} />
      <PayDialog p={paying} onClose={() => setPaying(null)} />
      <ConfirmDialog open={!!removing} onClose={() => setRemoving(null)} title={`Remove the ${removing?.vendor} bill?`} body={`${removing?.description}, ${removing ? money(s, removing.amount) : ''}. Use this for bills entered by mistake.`} confirm="Remove bill" danger onConfirm={() => { if (removing) { deletePayable(removing.id); toast('Bill removed.') } }} />
    </div>
  )
}

function AddPayable({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore()
  const blank = { vendor: '', category: 'utilities' as PayableCategory, description: '', amount: '', due: '' }
  const [f, setF] = useState(blank)
  useEffect(() => {
    if (open) setF({ ...blank, due: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10) })
  }, [open])
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Add a bill to pay"
      sub="Rent, a utility bill, salaries or any other expense."
      onSubmit={() => {
        addPayable({ vendor: f.vendor, category: f.category, description: f.description, amount: toPaisa(f.amount), dueAt: new Date(`${f.due}T17:00`).toISOString() })
        toast(`${f.vendor} added to To pay.`)
        onClose()
      }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">Add bill</Button>
        </>
      }
    >
      <div className="a-form">
        <Field label="Pay to" htmlFor="p-vendor" full>
          <input id="p-vendor" className="a-input" list="vendors" value={f.vendor} onChange={(e) => setF({ ...f, vendor: e.target.value })} placeholder="Nepal Electricity Authority" required autoFocus />
          <datalist id="vendors">
            {[...new Set(s.payables.map((p) => p.vendor))].map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
        </Field>
        <Field label="Category" htmlFor="p-cat">
          <select id="p-cat" className="a-select" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as PayableCategory })}>
            {Object.entries(CATS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </Field>
        <Field label="Amount" htmlFor="p-amt">
          <MoneyInput id="p-amt" value={f.amount} onChange={(v) => setF({ ...f, amount: v })} symbol={symbolFor(s)} required />
        </Field>
        <Field label="What it is for" htmlFor="p-desc">
          <input id="p-desc" className="a-input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Electricity, Mangsir" required />
        </Field>
        <Field label="Due date" htmlFor="p-due">
          <input id="p-due" className="a-input" type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} required />
        </Field>
      </div>
    </Dialog>
  )
}

function PayDialog({ p, onClose }: { p: Payable | null; onClose: () => void }) {
  const s = useStore()
  const left = p ? p.amount - paidOf(p) : 0
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<'bank' | 'cash' | 'qr'>('bank')
  const [ref, setRef] = useState('')
  useEffect(() => {
    if (p) {
      setAmount(String(toRupees(left)))
      setMethod('bank')
      setRef('')
    }
  }, [p, left])
  const amt = toPaisa(amount || 0)
  return (
    <Dialog
      open={!!p}
      onClose={onClose}
      title={p ? `Pay ${p.vendor}` : ''}
      sub={p ? `${p.description}. ${money(s, left)} left of ${money(s, p.amount)}.` : ''}
      onSubmit={() => {
        if (!p) return
        payPayable(p.id, amt, method, ref || undefined)
        toast(amt >= left ? `${p.vendor} paid in full.` : `${money(s, amt)} paid. ${money(s, left - amt)} left.`)
        onClose()
      }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!(amt > 0 && amt <= left)}>
            Record {money(s, amt)}
          </Button>
        </>
      }
    >
      <Tabs label="Paid by" value={method} onChange={setMethod} items={(['bank', 'cash', 'qr'] as const).map((m) => ({ value: m, label: methodLabel(m) }))} />
      <div className="a-form">
        <Field label="Amount" htmlFor="pp-amt" help={amt < left && amt > 0 ? 'A part payment. The rest stays open.' : undefined}>
          <MoneyInput id="pp-amt" value={amount} onChange={setAmount} symbol={symbolFor(s)} required />
        </Field>
        <Field label="Reference" htmlFor="pp-ref" help="Cheque, transfer or receipt number.">
          <input id="pp-ref" className="a-input" value={ref} onChange={(e) => setRef(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  )
}
