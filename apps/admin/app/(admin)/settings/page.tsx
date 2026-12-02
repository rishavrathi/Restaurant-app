'use client'

import { useEffect, useState } from 'react'
import { Save, Download, RotateCcw, ImageUp, Trash2 } from 'lucide-react'
import { useStore, isOwner, updateSettings, resetDemo, getState } from '@resto/core'
import { PageHead, Card, Button, Field, ConfirmDialog, toast } from '@/components/ui'
import { OwnerOnly } from '@/components/bits'
import type { Settings } from '@resto/core'

export default function SettingsPage() {
  const s = useStore()
  const [f, setF] = useState<Settings>(s.settings)
  const [resetting, setResetting] = useState(false)
  useEffect(() => setF(s.settings), [s.settings])
  if (!isOwner(s)) return <OwnerOnly title="Settings" />
  const dirty = JSON.stringify(f) !== JSON.stringify(s.settings)
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setF({ ...f, [k]: v })
  const pct = (bps: number) => String(bps / 100)
  const upload = (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return toast('Pick an image file, such as PNG, SVG or JPG.', { tone: 'danger' })
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const n = 256
      const k = Math.min(1, n / Math.max(img.naturalWidth || n, img.naturalHeight || n))
      const w = Math.round((img.naturalWidth || n) * k)
      const h = Math.round((img.naturalHeight || n) * k)
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      c.getContext('2d')!.drawImage(img, 0, 0, w, h)
      URL.revokeObjectURL(url)
      set('logo', c.toDataURL('image/png'))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      toast('That image could not be read. Try a PNG or JPG.', { tone: 'danger' })
    }
    img.src = url
  }

  const exportAll = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...getState(), session: undefined }, null, 2)], { type: 'application/json' }))
    a.download = `puzzles-export-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <form
      className="a-page"
      onSubmit={(e) => {
        e.preventDefault()
        updateSettings(f)
        toast('Settings saved. Every screen picks them up now.')
      }}
    >
      <PageHead
        title="Settings"
        sub="Outlet details, money rules and the limits admins work within. Only you can change these."
        actions={
          <>
            <Button variant="ghost" disabled={!dirty} onClick={() => setF(s.settings)}>
              Discard changes
            </Button>
            <Button type="submit" variant="primary" icon={<Save />} disabled={!dirty}>
              Save settings
            </Button>
          </>
        }
      />
      <div className="a-grid" style={{ alignItems: 'start' }}>
        <div className="a-span-6 a-stack">
          <Card title="Outlet" sub="Shown on bills, receipts and guest pages">
            <div className="a-form">
              <div className="is-full a-logo-field">
                <span className="a-logo-preview">{f.logo ? <img src={f.logo} alt="Restaurant logo" /> : <span>{(f.restaurant || 'P').trim().charAt(0).toUpperCase()}</span>}</span>
                <div className="a-stack-s" style={{ gap: 8 }}>
                  <span className="a-field-label">Logo</span>
                  <p className="a-help" style={{ margin: 0 }}>Shows in the sidebar, sign-in page and browser tab. A square PNG or SVG works best.</p>
                  <div className="a-row-s">
                    <label className="m-btn m-btn-xs m-btn-secondary" style={{ cursor: 'pointer' }}>
                      <span className="m-btn-label"><ImageUp aria-hidden="true" />{f.logo ? 'Replace logo' : 'Upload logo'}</span>
                      <input type="file" accept="image/*" className="a-sr" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }} />
                    </label>
                    {f.logo && (
                      <Button size="xs" variant="ghost" icon={<Trash2 />} onClick={() => set('logo', undefined)}>
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
              </div>
              <Field label="Restaurant name" htmlFor="st-r">
                <input id="st-r" className="a-input" value={f.restaurant} onChange={(e) => set('restaurant', e.target.value)} required />
              </Field>
              <Field label="Outlet name" htmlFor="st-o">
                <input id="st-o" className="a-input" value={f.outlet} onChange={(e) => set('outlet', e.target.value)} required />
              </Field>
              <Field label="Address" htmlFor="st-a" full>
                <input id="st-a" className="a-input" value={f.address} onChange={(e) => set('address', e.target.value)} />
              </Field>
              <Field label="Phone" htmlFor="st-p">
                <input id="st-p" className="a-input" type="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} />
              </Field>
              <Field label="Email" htmlFor="st-e">
                <input id="st-e" className="a-input" type="email" value={f.email} onChange={(e) => set('email', e.target.value)} />
              </Field>
              <Field label="Opens at" htmlFor="st-open">
                <input id="st-open" className="a-input" type="time" value={f.opensAt} onChange={(e) => set('opensAt', e.target.value)} />
              </Field>
              <Field label="Closes at" htmlFor="st-close">
                <input id="st-close" className="a-input" type="time" value={f.closesAt} onChange={(e) => set('closesAt', e.target.value)} />
              </Field>
              <Field label="Time zone" htmlFor="st-tz" full>
                <select id="st-tz" className="a-select" value={f.timezone} onChange={(e) => set('timezone', e.target.value)}>
                  <option value="Asia/Kathmandu">Kathmandu, UTC+5:45</option>
                  <option value="Asia/Kolkata">India, UTC+5:30</option>
                </select>
              </Field>
            </div>
          </Card>
          <Card title="Guest ordering" sub="How guests join a table from the QR code">
            <div className="a-form">
              <Field label="Session code length" htmlFor="st-code">
                <select id="st-code" className="a-select" value={f.codeLength} onChange={(e) => set('codeLength', Number(e.target.value))}>
                  <option value={4}>4 digits</option>
                  <option value={6}>6 digits</option>
                </select>
              </Field>
              <Field label="Wrong tries before a block" htmlFor="st-att" help="Staff get an alert when a phone is blocked.">
                <input id="st-att" className="a-input" type="number" min={3} max={10} value={f.attemptLimit} onChange={(e) => set('attemptLimit', Number(e.target.value))} />
              </Field>
            </div>
          </Card>
        </div>

        <div className="a-span-6 a-stack">
          <Card title="Money" sub="Applies to every new bill">
            <div className="a-form">
              <Field label="Currency" htmlFor="st-cur">
                <select id="st-cur" className="a-select" value={f.currency} onChange={(e) => set('currency', e.target.value as Settings['currency'])}>
                  <option value="NPR">Nepali rupee, रू</option>
                  <option value="INR">Indian rupee, ₹</option>
                </select>
              </Field>
              <Field label="Service charge, %" htmlFor="st-sc" help="Dine-in only.">
                <input id="st-sc" className="a-input" type="number" min={0} max={25} step="0.5" value={pct(f.serviceChargeBps)} onChange={(e) => set('serviceChargeBps', Math.round(Number(e.target.value) * 100))} />
              </Field>
              <Field label="Round totals to" htmlFor="st-round">
                <select id="st-round" className="a-select" value={f.roundTo} onChange={(e) => set('roundTo', Number(e.target.value))}>
                  <option value={1}>No rounding</option>
                  <option value={100}>Nearest 1</option>
                  <option value={500}>Nearest 5</option>
                  <option value={1000}>Nearest 10</option>
                </select>
              </Field>
              <Field label="Tax rate, %" htmlFor="st-tax" help="Tax is not handled yet. Bills carry no tax line.">
                <input id="st-tax" className="a-input" value="0" disabled />
              </Field>
            </div>
          </Card>
          <Card title="Limits for admins" sub="Above these, admins send you a request instead">
            <div className="a-form">
              <Field label="Largest discount, %" htmlFor="st-disc">
                <input id="st-disc" className="a-input" type="number" min={0} max={100} value={pct(f.discountLimitBps)} onChange={(e) => set('discountLimitBps', Math.round(Number(e.target.value) * 100))} />
              </Field>
              <Field label="Alert on ratings at or below" htmlFor="st-rate">
                <select id="st-rate" className="a-select" value={f.lowRatingThreshold} onChange={(e) => set('lowRatingThreshold', Number(e.target.value))}>
                  {[1, 2, 3].map((n) => (
                    <option key={n} value={n}>{n} stars</option>
                  ))}
                </select>
              </Field>
              <Field label="Remind before bills are due, days" htmlFor="st-rem">
                <input id="st-rem" className="a-input" type="number" min={0} max={30} value={f.payableReminderDays} onChange={(e) => set('payableReminderDays', Number(e.target.value))} />
              </Field>
              <Field label={`Loyalty points per ${f.currency === 'INR' ? '₹' : 'रू'} 100`} htmlFor="st-pts">
                <input id="st-pts" className="a-input" type="number" min={0} step="0.5" value={f.pointsPer100} onChange={(e) => set('pointsPer100', Number(e.target.value))} />
              </Field>
            </div>
          </Card>
          <Card title="Your data" sub="Everything Puzzles holds, in one file">
            <div className="a-row a-wrap">
              <Button icon={<Download />} onClick={exportAll}>
                Export all data
              </Button>
              <Button variant="danger" icon={<RotateCcw />} onClick={() => setResetting(true)}>
                Reset demo data
              </Button>
            </div>
            <p className="a-help">This is a demo. Data lives in this browser and resets each day so the numbers stay current.</p>
          </Card>
        </div>
      </div>
      <ConfirmDialog open={resetting} onClose={() => setResetting(false)} title="Reset the demo data?" body="Every change made in this browser goes, and Puzzles goes back to the seeded menu, floor, bills and accounts. You stay signed in." confirm="Reset demo" danger onConfirm={() => { resetDemo(); toast('Demo data reset.') }} />
    </form>
  )
}
