export type Paisa = number

const grouped = (decimals: number) =>
  new Intl.NumberFormat('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })

export function formatMoney(amount: Paisa, opts: { symbol?: string; decimals?: boolean } = {}) {
  const { symbol = 'Rs', decimals = amount % 100 !== 0 } = opts
  const sign = amount < 0 ? '−' : ''
  return `${sign}${symbol} ${grouped(decimals ? 2 : 0).format(Math.abs(amount) / 100)}`
}

export const applyBps = (amount: Paisa, bps: number): Paisa => Math.round((amount * bps) / 10_000)

export function splitEvenly(total: Paisa, parts: number): Paisa[] {
  const base = Math.floor(total / parts)
  const extra = total - base * parts
  return Array.from({ length: parts }, (_, i) => base + (i < extra ? 1 : 0))
}
