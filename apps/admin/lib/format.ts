const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })
const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const dateLong = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const dateTime = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short' })
const num = new Intl.NumberFormat('en-IN')

export const fmtTime = (iso: string) => time.format(new Date(iso))
export const fmtDate = (iso: string) => date.format(new Date(iso))
export const fmtDateLong = (iso: string | Date) => dateLong.format(new Date(iso))
export const fmtDateTime = (iso: string) => dateTime.format(new Date(iso))
export const fmtWeekday = (iso: string) => weekday.format(new Date(iso))
export const fmtNum = (n: number) => num.format(n)

export function since(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000))
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.floor(h / 24)
  return d === 1 ? 'yesterday' : `${d} days ago`
}

export function mins(iso: string) {
  const m = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000))
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
}

export function daysFrom(iso: string) {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const d = new Date(iso)
  d.setHours(0, 0, 0, 0)
  return Math.round((d.getTime() - start.getTime()) / 86_400_000)
}

export function dueText(iso: string) {
  const d = daysFrom(iso)
  if (d === 0) return 'Due today'
  if (d === 1) return 'Due tomorrow'
  if (d > 1) return `Due in ${d} days`
  return d === -1 ? '1 day late' : `${-d} days late`
}

export const toRupees = (paisa: number) => +(paisa / 100).toFixed(2)
export const toPaisa = (rupees: string | number) => Math.round(Number(rupees) * 100)

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')

export function downloadCsv(name: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(',')).join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

export const compactMoney = (paisa: number) => {
  const r = paisa / 100
  if (r >= 1e7) return `${+(r / 1e7).toFixed(1)}Cr`
  if (r >= 1e5) return `${+(r / 1e5).toFixed(1)}L`
  if (r >= 1e3) return `${+(r / 1e3).toFixed(1)}k`
  return String(Math.round(r))
}

export const hourLabel = (h: number) => `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`
