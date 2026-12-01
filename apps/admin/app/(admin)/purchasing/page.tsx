'use client'

import { useEffect, useRef, useState } from 'react'
import { Plus, Send, PackageCheck, X, Truck, Pencil } from 'lucide-react'
import { newId } from '@resto/domain'
import { useStore, money, createPO, sendPO, cancelPO, receivePO, upsertSupplier, symbolFor } from '@/lib/store'
import { fmtDate, toPaisa, toRupees } from '@/lib/format'
import { PageHead, Button, Status, Empty, Dialog, Field, Tabs, MoneyInput, ConfirmDialog, toast, tone } from '@/components/ui'
import { useQueryFlag } from '@/components/bits'
import type { POStatus, PurchaseOrder, Supplier } from '@/lib/types'

const ST: Record<POStatus, [string, string]> = { draft: ['Draft', tone.muted], sent: ['Sent', tone.sky], partly_received: ['Part received', tone.butter], received: ['Received', tone.success], cancelled: ['Cancelled', tone.danger] }

export default function Purchasing() {
  const s = useStore()
  const [view, setView] = useState<'orders' | 'suppliers'>('orders')
  const [creating, setCreating] = useState(false)
  const [receiving, setReceiving] = useState<PurchaseOrder | null>(null)
  const [cancelling, setCancelling] = useState<PurchaseOrder | null>(null)
  const [supplier, setSupplier] = useState<Supplier | null>(null)
  const [flag] = useQueryFlag('new')
  useEffect(() => {
    if (flag) setCreating(true)
  }, [flag])
  const value = (po: PurchaseOrder) => po.lines.reduce((a, l) => a + Math.round(l.qty * l.cost), 0)
  const openPOs = s.pos.filter((p) => ['draft', 'sent', 'partly_received'].includes(p.status))

  return (
    <div className="a-page">
      <PageHead
        title="Purchasing"
        sub={`${openPOs.length} orders in progress worth ${money(s, openPOs.reduce((a, p) => a + value(p), 0))}. Receiving stock raises it on the shelf and adds the supplier's bill to To pay.`}
        actions={
          view === 'orders' ? (
            <Button variant="primary" icon={<Plus />} onClick={() => setCreating(true)}>
              New purchase order
            </Button>
          ) : (
            <Button variant="primary" icon={<Plus />} onClick={() => setSupplier({ id: newId(), name: '', contact: '', phone: '', email: '', termsDays: 15, supplies: '' })}>
              Add supplier
            </Button>
          )
        }
      />
      <Tabs label="Purchasing" value={view} onChange={setView} items={[{ value: 'orders', label: 'Purchase orders', count: s.pos.length }, { value: 'suppliers', label: 'Suppliers', count: s.suppliers.length }]} />

      <div className="a-card is-flush">
        <div className="a-table-wrap">
          {view === 'orders' ? (
            s.pos.length === 0 ? (
              <Empty icon={<Truck />} title="No purchase orders yet." body="Make one here, or from the To buy list on the Stock page." />
            ) : (
              <table className="a-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Items</th>
                    <th>Expected</th>
                    <th className="is-num">Value</th>
                    <th>Status</th>
                    <th className="is-actions"><span className="a-sr">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {s.pos.map((po) => {
                    const sup = s.suppliers.find((x) => x.id === po.supplierId)
                    return (
                      <tr key={po.id} className={po.status === 'cancelled' ? 'is-muted' : ''}>
                        <td>
                          <div className="a-cell-main">
                            <strong>PO-{po.no}</strong>
                            <span>{sup?.name}</span>
                          </div>
                        </td>
                        <td className="a-muted" style={{ maxWidth: 320 }}>
                          <span className="a-ellipsis" style={{ display: 'block' }}>
                            {po.lines.map((l) => s.stock.find((i) => i.id === l.stockId)?.name).filter(Boolean).join(', ')}
                          </span>
                        </td>
                        <td className="a-muted">{fmtDate(po.expectedAt)}</td>
                        <td className="is-num a-strong">{money(s, value(po))}</td>
                        <td>
                          <Status c={ST[po.status][1]}>{ST[po.status][0]}</Status>
                        </td>
                        <td className="is-actions">
                          {po.status === 'draft' && (
                            <Button size="xs" icon={<Send />} onClick={() => { sendPO(po.id); toast(`PO-${po.no} emailed to ${sup?.name}.`) }}>
                              Send
                            </Button>
                          )}
                          {['sent', 'partly_received'].includes(po.status) && (
                            <Button size="xs" icon={<PackageCheck />} onClick={() => setReceiving(po)}>
                              Receive
                            </Button>
                          )}
                          {['draft', 'sent'].includes(po.status) && <Button size="xs" variant="ghost" icon={<X />} aria-label={`Cancel PO-${po.no}`} onClick={() => setCancelling(po)} />}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )
          ) : (
            <table className="a-table">
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>Supplies</th>
                  <th>Contact</th>
                  <th className="is-num">Terms</th>
                  <th className="is-actions"><span className="a-sr">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {s.suppliers.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <div className="a-cell-main">
                        <strong>{x.name}</strong>
                        <span>{x.email}</span>
                      </div>
                    </td>
                    <td className="a-muted">{x.supplies}</td>
                    <td>
                      <div className="a-cell-main">
                        <span style={{ color: 'var(--ink)', fontSize: 14 }}>{x.contact}</span>
                        <span>{x.phone}</span>
                      </div>
                    </td>
                    <td className="is-num">{x.termsDays} days</td>
                    <td className="is-actions">
                      <Button size="xs" variant="ghost" icon={<Pencil />} aria-label={`Edit ${x.name}`} onClick={() => setSupplier(x)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <NewPO open={creating} onClose={() => setCreating(false)} />
      <ReceiveDialog po={receiving} onClose={() => setReceiving(null)} />
      <SupplierDialog sup={supplier} onClose={() => setSupplier(null)} />
      <ConfirmDialog open={!!cancelling} onClose={() => setCancelling(null)} title={`Cancel PO-${cancelling?.no}?`} body={cancelling?.status === 'sent' ? 'The supplier already has this order. Call them too.' : 'The draft is kept as cancelled for the record.'} confirm="Cancel order" danger onConfirm={() => { if (cancelling) { cancelPO(cancelling.id); toast(`PO-${cancelling.no} cancelled.`) } }} />
    </div>
  )
}

type Draft = { key: string; stockId: string; qty: string; cost: string }

function NewPO({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore()
  const [sup, setSup] = useState('')
  const [lines, setLines] = useState<Draft[]>([])
  const send = useRef(true)
  useEffect(() => {
    if (!open) return
    const first = s.suppliers[0]?.id ?? ''
    setSup(first)
    setLines([])
  }, [open, s.suppliers])
  const items = s.stock.filter((i) => i.supplierId === sup)
  const total = lines.reduce((a, l) => a + Math.round(Number(l.qty || 0) * toPaisa(l.cost || 0)), 0)
  const valid = lines.length > 0 && lines.every((l) => l.stockId && Number(l.qty) > 0)
  const addLine = () => {
    const i = items.find((x) => !lines.some((l) => l.stockId === x.id))
    setLines([...lines, { key: newId(), stockId: i?.id ?? '', qty: i ? String(+(Math.max(i.par - i.onHand, 1)).toFixed(2)) : '', cost: i ? String(toRupees(i.cost)) : '' }])
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      wide
      title="New purchase order"
      sub="Sending emails the order to the supplier. A draft waits here until you send it."
      onSubmit={() => {
        createPO(sup, lines.map((l) => ({ stockId: l.stockId, qty: Number(l.qty), cost: toPaisa(l.cost || 0) })), send.current)
        toast(send.current ? `Order emailed to ${s.suppliers.find((x) => x.id === sup)?.name}.` : 'Draft saved.')
        onClose()
      }}
      footer={
        <>
          <span className="a-grow a-strong" style={{ color: 'var(--ink)', fontSize: 16 }}>Total {money(s, total)}</span>
          <Button variant="ghost" type="submit" disabled={!valid} onClick={() => (send.current = false)}>
            Save draft
          </Button>
          <Button variant="primary" type="submit" icon={<Send />} disabled={!valid} onClick={() => (send.current = true)}>
            Send to supplier
          </Button>
        </>
      }
    >
      <Field label="Supplier" htmlFor="po-sup">
        <select id="po-sup" className="a-select" value={sup} onChange={(e) => { setSup(e.target.value); setLines([]) }}>
          {s.suppliers.map((x) => (
            <option key={x.id} value={x.id}>{x.name}</option>
          ))}
        </select>
      </Field>
      <div className="a-stack-s">
        <span className="a-field-label">Items</span>
        {lines.length === 0 && <p className="a-muted a-small">Add the items you want from this supplier.</p>}
        {lines.map((l, k) => {
          const it = s.stock.find((i) => i.id === l.stockId)
          return (
            <div key={l.key} className="a-row">
              <select className="a-select a-grow" value={l.stockId} aria-label={`Item ${k + 1}`} onChange={(e) => { const i = s.stock.find((x) => x.id === e.target.value); setLines(lines.map((x) => (x.key === l.key ? { ...x, stockId: e.target.value, cost: i ? String(toRupees(i.cost)) : x.cost } : x))) }}>
                {items.map((i) => (
                  <option key={i.id} value={i.id}>{i.name}</option>
                ))}
              </select>
              <input className="a-input a-num" style={{ width: 96 }} type="number" step="0.01" min={0} value={l.qty} aria-label={`Quantity of item ${k + 1}`} onChange={(e) => setLines(lines.map((x) => (x.key === l.key ? { ...x, qty: e.target.value } : x)))} />
              <span className="a-muted a-small" style={{ width: 48 }}>{it?.unit}</span>
              <div style={{ width: 140, flex: 'none' }}>
                <MoneyInput value={l.cost} onChange={(v) => setLines(lines.map((x) => (x.key === l.key ? { ...x, cost: v } : x)))} symbol={symbolFor(s)} />
              </div>
              <Button variant="ghost" icon={<X />} aria-label={`Remove item ${k + 1}`} onClick={() => setLines(lines.filter((x) => x.key !== l.key))} />
            </div>
          )
        })}
        <Button variant="ghost" size="xs" icon={<Plus />} style={{ alignSelf: 'flex-start' }} onClick={addLine} disabled={items.length === 0}>
          Add item
        </Button>
      </div>
    </Dialog>
  )
}

function ReceiveDialog({ po, onClose }: { po: PurchaseOrder | null; onClose: () => void }) {
  const s = useStore()
  const [got, setGot] = useState<Record<string, string>>({})
  const [bill, setBill] = useState(true)
  useEffect(() => {
    if (po) setGot(Object.fromEntries(po.lines.map((l) => [l.stockId, String(+(l.qty - l.received).toFixed(2))])))
  }, [po])
  const value = po ? po.lines.reduce((a, l) => a + Math.round(Number(got[l.stockId] || 0) * l.cost), 0) : 0
  return (
    <Dialog
      open={!!po}
      onClose={onClose}
      wide
      title={`Receive PO-${po?.no}`}
      sub="Enter what actually came in. Anything short stays open on the order."
      onSubmit={() => {
        if (!po) return
        receivePO(po.id, Object.fromEntries(Object.entries(got).map(([k, v]) => [k, Number(v) || 0])), bill)
        toast(`Stock received${bill ? ` and ${money(s, value)} added to To pay` : ''}.`)
        onClose()
      }}
      footer={
        <>
          <label className="a-check a-grow">
            <input type="checkbox" checked={bill} onChange={(e) => setBill(e.target.checked)} />
            Add the supplier&apos;s bill to To pay
          </label>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={value === 0}>Receive {money(s, value)}</Button>
        </>
      }
    >
      <div className="a-list">
        {po?.lines.map((l) => {
          const it = s.stock.find((i) => i.id === l.stockId)
          const left = +(l.qty - l.received).toFixed(2)
          return (
            <div key={l.stockId} className="a-list-row">
              <div className="a-cell-main a-grow">
                <strong>{it?.name}</strong>
                <span>
                  Ordered {l.qty} {it?.unit}
                  {l.received ? `, ${l.received} already in` : ''} · {money(s, l.cost)} each
                </span>
              </div>
              <input className="a-input a-num" style={{ width: 120 }} type="number" step="0.01" min={0} max={left} value={got[l.stockId] ?? ''} disabled={left <= 0} onChange={(e) => setGot({ ...got, [l.stockId]: e.target.value })} aria-label={`Received ${it?.name}`} />
              <span className="a-muted a-small" style={{ width: 48 }}>{it?.unit}</span>
            </div>
          )
        })}
      </div>
    </Dialog>
  )
}

function SupplierDialog({ sup, onClose }: { sup: Supplier | null; onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState<Supplier | null>(sup)
  useEffect(() => setF(sup), [sup])
  const isNew = sup && !s.suppliers.some((x) => x.id === sup.id)
  return (
    <Dialog
      open={!!sup}
      onClose={onClose}
      wide
      title={isNew ? 'Add a supplier' : `Edit ${sup?.name}`}
      onSubmit={() => {
        if (!f) return
        upsertSupplier(f)
        toast(`${f.name} saved.`)
        onClose()
      }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">Save supplier</Button>
        </>
      }
    >
      {f && (
        <div className="a-form">
          <Field label="Business name" htmlFor="sp-name" full>
            <input id="sp-name" className="a-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required autoFocus />
          </Field>
          <Field label="Contact person" htmlFor="sp-contact">
            <input id="sp-contact" className="a-input" value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} />
          </Field>
          <Field label="Phone" htmlFor="sp-phone">
            <input id="sp-phone" className="a-input" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          </Field>
          <Field label="Email for orders" htmlFor="sp-email">
            <input id="sp-email" className="a-input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
          </Field>
          <Field label="Payment terms, days" htmlFor="sp-terms" help="Sets the due date on their bills.">
            <input id="sp-terms" className="a-input" type="number" min={0} value={f.termsDays} onChange={(e) => setF({ ...f, termsDays: Number(e.target.value) })} />
          </Field>
          <Field label="What they supply" htmlFor="sp-sup" full>
            <input id="sp-sup" className="a-input" value={f.supplies} onChange={(e) => setF({ ...f, supplies: e.target.value })} placeholder="Vegetables, herbs, fruit" />
          </Field>
        </div>
      )}
    </Dialog>
  )
}
