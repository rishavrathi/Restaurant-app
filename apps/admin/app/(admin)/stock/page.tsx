'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Plus, Search, Pencil, Trash2, ClipboardCheck, PackageMinus, ShoppingCart, Package, TriangleAlert, Scale } from 'lucide-react'
import { newId } from '@resto/domain'
import { useStore, money, lowStock, upsertStock, deleteStock, logWaste, recordCount, createPO, symbolFor } from '@/lib/store'
import { fmtDate, fmtDateTime, since, toPaisa, toRupees } from '@/lib/format'
import { PageHead, Button, Empty, Dialog, Field, Tabs, MoneyInput, Stat, ConfirmDialog, toast } from '@/components/ui'
import type { StockItem } from '@/lib/types'

export default function Stock() {
  const s = useStore()
  const [view, setView] = useState<'levels' | 'low' | 'waste' | 'counts'>('levels')
  const [group, setGroup] = useState('all')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<StockItem | null>(null)
  const [removing, setRemoving] = useState<StockItem | null>(null)
  const [waste, setWaste] = useState<string | null>(null)
  const [counting, setCounting] = useState(false)
  const groups = [...new Set(s.stock.map((i) => i.group))]
  const low = lowStock(s)
  const value = s.stock.reduce((a, i) => a + Math.round(i.onHand * i.cost), 0)
  const weekAgo = Date.now() - 7 * 86_400_000
  const wasteWeek = s.waste.filter((w) => new Date(w.at).getTime() > weekAgo).reduce((a, w) => a + Math.round(w.qty * (s.stock.find((i) => i.id === w.stockId)?.cost ?? 0)), 0)
  const list = useMemo(() => s.stock.filter((i) => (group === 'all' || i.group === group) && i.name.toLowerCase().includes(q.toLowerCase())), [s.stock, group, q])

  const orderLow = () => {
    const bySupplier = new Map<string, StockItem[]>()
    low.forEach((i) => bySupplier.set(i.supplierId, [...(bySupplier.get(i.supplierId) ?? []), i]))
    bySupplier.forEach((items, sup) => createPO(sup, items.map((i) => ({ stockId: i.id, qty: +(i.par - i.onHand).toFixed(2), cost: i.cost })), false))
    toast(`${bySupplier.size} draft purchase orders made. Review and send them from Purchasing.`)
  }

  return (
    <div className="a-page">
      <PageHead
        title="Stock"
        sub="What's on the shelves, what's running low, what was thrown away and what the last count found."
        actions={
          <>
            <Button icon={<ClipboardCheck />} onClick={() => setCounting(true)}>
              Count stock
            </Button>
            <Button icon={<PackageMinus />} onClick={() => setWaste('')}>
              Log waste
            </Button>
            <Button variant="primary" icon={<Plus />} onClick={() => setEdit({ id: newId(), name: '', unit: 'kg', group: groups[0] ?? 'Dry goods', onHand: 0, min: 0, par: 0, cost: 0, supplierId: s.suppliers[0]?.id ?? '' })}>
              Add stock item
            </Button>
          </>
        }
      />
      <div className="a-grid">
        <div className="a-span-3">
          <Stat label="Stock value" value={money(s, value)} icon={<Package />} foot={<span>{s.stock.length} items at current cost</span>} />
        </div>
        <div className="a-span-3">
          <Stat label="Running low" value={<span className={low.length ? 'a-danger' : ''}>{low.length}</span>} icon={<TriangleAlert />} foot={<span>Below their minimum</span>} />
        </div>
        <div className="a-span-3">
          <Stat label="Waste, 7 days" value={money(s, wasteWeek)} icon={<PackageMinus />} foot={<span>{s.waste.filter((w) => new Date(w.at).getTime() > weekAgo).length} entries</span>} />
        </div>
        <div className="a-span-3">
          <Stat label="Last count" value={s.counts[0] ? since(s.counts[0].at) : 'Never'} icon={<Scale />} foot={<span>{s.counts[0] ? `${s.counts[0].by}, ${s.counts[0].lines.length} items` : 'Count the shelves weekly'}</span>} />
        </div>
      </div>

      <div className="a-toolbar">
        <Tabs label="Stock" value={view} onChange={setView} items={[{ value: 'levels', label: 'Levels', count: s.stock.length }, { value: 'low', label: 'To buy', count: low.length }, { value: 'waste', label: 'Waste log', count: s.waste.length }, { value: 'counts', label: 'Counts', count: s.counts.length }]} />
        {view === 'levels' && (
          <>
            <div className="a-grow" />
            <select className="a-select" value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Group">
              <option value="all">All groups</option>
              {groups.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
            <div className="a-search">
              <Search aria-hidden="true" />
              <input className="a-input" placeholder="Search stock" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search stock" />
            </div>
          </>
        )}
        {view === 'low' && low.length > 0 && (
          <>
            <div className="a-grow" />
            <Button variant="ink" icon={<ShoppingCart />} onClick={orderLow}>
              Make purchase orders
            </Button>
          </>
        )}
      </div>

      <div className="a-card is-flush">
        <div className="a-table-wrap">
          {view === 'levels' && (
            <table className="a-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th style={{ width: 220 }}>On hand</th>
                  <th className="is-num">Minimum</th>
                  <th className="is-num">Unit cost</th>
                  <th className="is-num">Value</th>
                  <th className="is-actions"><span className="a-sr">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {list.map((i) => {
                  const isLow = i.onHand < i.min
                  return (
                    <tr key={i.id}>
                      <td>
                        <div className="a-cell-main">
                          <strong>{i.name}</strong>
                          <span>
                            {i.group} · {s.suppliers.find((x) => x.id === i.supplierId)?.name}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="a-stack-s" style={{ gap: 6 }}>
                          <span className={`a-num a-strong ${isLow ? 'a-danger' : ''}`}>
                            {i.onHand} {i.unit}
                          </span>
                          <div className="a-bar" style={{ height: 6 }} role="img" aria-label={`${Math.round((i.onHand / Math.max(i.par, 1)) * 100)}% of par level`}>
                            <i style={{ width: `${Math.min(100, (i.onHand / Math.max(i.par, 1)) * 100)}%`, background: isLow ? 'var(--danger)' : 'var(--pop-mint)' }} />
                          </div>
                        </div>
                      </td>
                      <td className="is-num a-muted">
                        {i.min} {i.unit}
                      </td>
                      <td className="is-num">{money(s, i.cost, i.cost % 100 !== 0)}</td>
                      <td className="is-num a-strong">{money(s, Math.round(i.onHand * i.cost))}</td>
                      <td className="is-actions">
                        <Button size="xs" variant="ghost" icon={<PackageMinus />} aria-label={`Log waste of ${i.name}`} onClick={() => setWaste(i.id)} />
                        <Button size="xs" variant="ghost" icon={<Pencil />} aria-label={`Edit ${i.name}`} onClick={() => setEdit(i)} />
                        <Button size="xs" variant="ghost" icon={<Trash2 />} aria-label={`Remove ${i.name}`} onClick={() => setRemoving(i)} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
          {view === 'low' &&
            (low.length === 0 ? (
              <Empty icon={<Package />} title="Nothing to buy." body="Items below their minimum level appear here with a suggested quantity to bring them back to par." />
            ) : (
              <table className="a-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Supplier</th>
                    <th className="is-num">On hand</th>
                    <th className="is-num">Suggested</th>
                    <th className="is-num">Est. cost</th>
                  </tr>
                </thead>
                <tbody>
                  {low.map((i) => {
                    const need = +(i.par - i.onHand).toFixed(2)
                    return (
                      <tr key={i.id}>
                        <td className="a-strong">{i.name}</td>
                        <td className="a-muted">{s.suppliers.find((x) => x.id === i.supplierId)?.name}</td>
                        <td className="is-num a-danger">
                          {i.onHand} {i.unit}
                        </td>
                        <td className="is-num a-strong">
                          {need} {i.unit}
                        </td>
                        <td className="is-num">{money(s, Math.round(need * i.cost))}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            ))}
          {view === 'waste' && (
            <table className="a-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th className="is-num">Quantity</th>
                  <th>Reason</th>
                  <th>By</th>
                  <th>When</th>
                  <th className="is-num">Cost</th>
                </tr>
              </thead>
              <tbody>
                {s.waste.map((w) => {
                  const i = s.stock.find((x) => x.id === w.stockId)
                  return (
                    <tr key={w.id}>
                      <td className="a-strong">{i?.name ?? 'Removed item'}</td>
                      <td className="is-num">
                        {w.qty} {i?.unit}
                      </td>
                      <td>
                        <span className="m-pill">{w.reason}</span>
                      </td>
                      <td>{w.by}</td>
                      <td className="a-muted">{fmtDateTime(w.at)}</td>
                      <td className="is-num a-danger">{money(s, Math.round(w.qty * (i?.cost ?? 0)))}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
          {view === 'counts' &&
            (s.counts.length === 0 ? (
              <Empty icon={<Scale />} title="No counts yet." action={<Button variant="primary" onClick={() => setCounting(true)}>Count stock</Button>} />
            ) : (
              <table className="a-table">
                <thead>
                  <tr>
                    <th>Count</th>
                    <th className="is-num">Items</th>
                    <th className="is-num">Differences</th>
                    <th className="is-num">Value lost or found</th>
                  </tr>
                </thead>
                <tbody>
                  {s.counts.map((c) => {
                    const diff = c.lines.reduce((a, l) => a + Math.round((l.counted - l.expected) * (s.stock.find((i) => i.id === l.stockId)?.cost ?? 0)), 0)
                    return (
                      <tr key={c.id}>
                        <td>
                          <div className="a-cell-main">
                            <strong>{fmtDate(c.at)}</strong>
                            <span>{c.by}</span>
                          </div>
                        </td>
                        <td className="is-num">{c.lines.length}</td>
                        <td className="is-num">{c.lines.filter((l) => l.counted !== l.expected).length}</td>
                        <td className={`is-num a-strong ${diff < 0 ? 'a-danger' : diff > 0 ? 'a-success' : ''}`}>{diff === 0 ? 'None' : money(s, diff)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            ))}
        </div>
      </div>

      {view === 'low' && low.length > 0 && (
        <p className="a-muted a-small">
          Purchase orders are made as drafts, one per supplier. Check and send them from <Link href="/purchasing" className="a-accent">Purchasing</Link>.
        </p>
      )}

      <StockDialog item={edit} onClose={() => setEdit(null)} />
      <WasteDialog stockId={waste} onClose={() => setWaste(null)} />
      <CountDialog open={counting} onClose={() => setCounting(false)} />
      <ConfirmDialog open={!!removing} onClose={() => setRemoving(null)} title={`Remove ${removing?.name}?`} body="Recipes and purchase orders that use it keep their history." confirm="Remove item" danger onConfirm={() => { if (removing) { deleteStock(removing.id); toast(`${removing.name} removed.`) } }} />
    </div>
  )
}

function StockDialog({ item, onClose }: { item: StockItem | null; onClose: () => void }) {
  const s = useStore()
  const [f, setF] = useState<StockItem | null>(item)
  const [cost, setCost] = useState('')
  useEffect(() => {
    setF(item)
    setCost(item ? String(toRupees(item.cost)) : '')
  }, [item])
  const isNew = item && !s.stock.some((x) => x.id === item.id)
  const n = (v: string) => Math.max(0, Number(v) || 0)
  return (
    <Dialog
      open={!!item}
      onClose={onClose}
      wide
      title={isNew ? 'Add a stock item' : `Edit ${item?.name}`}
      onSubmit={() => {
        if (!f) return
        upsertStock({ ...f, cost: toPaisa(cost || 0) })
        toast(`${f.name} saved.`)
        onClose()
      }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">Save item</Button>
        </>
      }
    >
      {f && (
        <div className="a-form">
          <Field label="Name" htmlFor="s-name" full>
            <input id="s-name" className="a-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Chicken, boneless" required autoFocus />
          </Field>
          <Field label="Group" htmlFor="s-group">
            <input id="s-group" className="a-input" list="groups" value={f.group} onChange={(e) => setF({ ...f, group: e.target.value })} required />
            <datalist id="groups">
              {[...new Set(s.stock.map((i) => i.group))].map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </Field>
          <Field label="Counted in" htmlFor="s-unit" help="kg, L, pcs, bottle, tin">
            <input id="s-unit" className="a-input" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} required />
          </Field>
          <Field label="On hand" htmlFor="s-on">
            <input id="s-on" className="a-input" type="number" step="0.01" min={0} value={f.onHand} onChange={(e) => setF({ ...f, onHand: n(e.target.value) })} />
          </Field>
          <Field label="Cost per unit" htmlFor="s-cost">
            <MoneyInput id="s-cost" value={cost} onChange={setCost} symbol={symbolFor(s)} />
          </Field>
          <Field label="Minimum" htmlFor="s-min" help="Below this, it shows as running low.">
            <input id="s-min" className="a-input" type="number" step="0.01" min={0} value={f.min} onChange={(e) => setF({ ...f, min: n(e.target.value) })} />
          </Field>
          <Field label="Par level" htmlFor="s-par" help="What a full shelf holds. Orders top up to this.">
            <input id="s-par" className="a-input" type="number" step="0.01" min={0} value={f.par} onChange={(e) => setF({ ...f, par: n(e.target.value) })} />
          </Field>
          <Field label="Supplier" htmlFor="s-sup" full>
            <select id="s-sup" className="a-select" value={f.supplierId} onChange={(e) => setF({ ...f, supplierId: e.target.value })}>
              {s.suppliers.map((x) => (
                <option key={x.id} value={x.id}>{x.name}</option>
              ))}
            </select>
          </Field>
        </div>
      )}
    </Dialog>
  )
}

const WASTE = ['Spoiled', 'Past date', 'Dropped', 'Overproduction', 'Burnt', 'Broken bottle', 'Returned by guest']

function WasteDialog({ stockId, onClose }: { stockId: string | null; onClose: () => void }) {
  const s = useStore()
  const [id, setId] = useState('')
  const [qty, setQty] = useState('')
  const [reason, setReason] = useState('')
  useEffect(() => {
    if (stockId !== null) {
      setId(stockId || s.stock[0]?.id || '')
      setQty('')
      setReason('')
    }
  }, [stockId, s.stock])
  const item = s.stock.find((i) => i.id === id)
  return (
    <Dialog
      open={stockId !== null}
      onClose={onClose}
      title="Log waste"
      sub="Stock goes down and the cost shows in the waste report."
      onSubmit={() => {
        logWaste(id, Number(qty), reason)
        toast(`${qty} ${item?.unit} of ${item?.name} logged as waste.`)
        onClose()
      }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!reason || !(Number(qty) > 0)}>Log waste</Button>
        </>
      }
    >
      <div className="a-form">
        <Field label="Item" htmlFor="w-item" full>
          <select id="w-item" className="a-select" value={id} onChange={(e) => setId(e.target.value)}>
            {s.stock.map((i) => (
              <option key={i.id} value={i.id}>{i.name}</option>
            ))}
          </select>
        </Field>
        <Field label={`Quantity${item ? `, ${item.unit}` : ''}`} htmlFor="w-qty" help={item ? `${item.onHand} ${item.unit} on hand.` : undefined}>
          <input id="w-qty" className="a-input" type="number" step="0.01" min={0} max={item?.onHand} value={qty} onChange={(e) => setQty(e.target.value)} required />
        </Field>
        <Field label="Reason" htmlFor="w-reason">
          <select id="w-reason" className="a-select" value={reason} onChange={(e) => setReason(e.target.value)} required>
            <option value="">Choose a reason</option>
            {WASTE.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </Field>
      </div>
    </Dialog>
  )
}

function CountDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore()
  const groups = [...new Set(s.stock.map((i) => i.group))]
  const [group, setGroup] = useState(groups[0] ?? '')
  const [counts, setCounts] = useState<Record<string, string>>({})
  useEffect(() => {
    if (open) setCounts({})
  }, [open])
  const items = s.stock.filter((i) => i.group === group)
  const entered = Object.entries(counts).filter(([, v]) => v !== '')
  return (
    <Dialog
      open={open}
      onClose={onClose}
      wide
      title="Count stock"
      sub="Enter what is actually on the shelf. The count replaces the expected amount and records the difference."
      onSubmit={() => {
        recordCount(entered.map(([stockId, v]) => ({ stockId, counted: Number(v) })))
        toast(`Count saved for ${entered.length} items.`)
        onClose()
      }}
      footer={
        <>
          <span className="a-grow">{entered.length} items counted</span>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!entered.length}>Save count</Button>
        </>
      }
    >
      <Tabs label="Group" value={group} onChange={setGroup} items={groups.map((g) => ({ value: g, label: g }))} />
      <div className="a-list">
        {items.map((i) => {
          const v = counts[i.id]
          const diff = v !== undefined && v !== '' ? +(Number(v) - i.onHand).toFixed(2) : null
          return (
            <div key={i.id} className="a-list-row">
              <div className="a-cell-main a-grow">
                <strong>{i.name}</strong>
                <span>
                  Expected {i.onHand} {i.unit}
                  {diff !== null && diff !== 0 && (
                    <span className={diff < 0 ? 'a-danger' : 'a-success'}>
                      {' '}
                      · {diff > 0 ? '+' : ''}
                      {diff} {i.unit}
                    </span>
                  )}
                </span>
              </div>
              <input className="a-input a-num" style={{ width: 120 }} type="number" step="0.01" min={0} placeholder={String(i.onHand)} value={v ?? ''} onChange={(e) => setCounts({ ...counts, [i.id]: e.target.value })} aria-label={`Counted ${i.name}, ${i.unit}`} />
              <span className="a-muted a-small" style={{ width: 56 }}>{i.unit}</span>
            </div>
          )
        })}
      </div>
    </Dialog>
  )
}

