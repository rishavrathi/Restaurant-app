import { applyBps, type Paisa } from './money'

export type BillConfig = {
  serviceChargeBps: number
  taxBps: number
  taxOnServiceCharge: boolean
  roundTo: Paisa
}

export type BillLine = { unitPrice: Paisa; qty: number }

export type Discount = { kind: 'flat'; amount: Paisa } | { kind: 'percent'; bps: number }

export type BillTotals = {
  subtotal: Paisa
  discount: Paisa
  serviceCharge: Paisa
  tax: Paisa
  rounding: Paisa
  total: Paisa
}

export function computeBill(lines: readonly BillLine[], config: BillConfig, discount?: Discount): BillTotals {
  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.qty, 0)
  const off = !discount ? 0 : discount.kind === 'flat' ? discount.amount : applyBps(subtotal, discount.bps)
  const discountAmt = Math.min(Math.max(off, 0), subtotal)
  const net = subtotal - discountAmt
  const serviceCharge = applyBps(net, config.serviceChargeBps)
  const tax = applyBps(config.taxOnServiceCharge ? net + serviceCharge : net, config.taxBps)
  const raw = net + serviceCharge + tax
  const total = config.roundTo > 1 ? Math.round(raw / config.roundTo) * config.roundTo : raw
  return { subtotal, discount: discountAmt, serviceCharge, tax, rounding: total - raw, total }
}
