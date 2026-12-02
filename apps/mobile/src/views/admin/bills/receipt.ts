import { fmtDateTime, methodLabel, money, tabTotals } from '@resto/core'
import type { State, Tab } from '@resto/core'

const esc = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export function receiptHtml(s: State, t: Tab) {
  const tot = tabTotals(s, t)
  const m = (n: number) => money(s, n)
  const rows = t.lines.filter((l) => l.state !== 'voided').map((l) => `<tr><td>${l.qty} × ${esc(l.name)}</td><td>${m(l.price * l.qty)}</td></tr>`).join('')
  const who = t.tableLabel ? `Table ${t.tableLabel}` : esc(t.name ?? '')
  return `<!doctype html><html><head><meta charset="utf-8"><title>Bill ${t.billNo ?? t.no}</title><style>body{font-family:Georgia,serif;width:300px;margin:24px auto;color:#1b1a17}h1{font-size:22px;margin:0}p{margin:2px 0;font-size:12px;color:#67645b}table{width:100%;border-collapse:collapse;margin:16px 0;font-family:Arial,sans-serif;font-size:13px}td{padding:4px 0}td:last-child{text-align:right}.t td{border-top:1px solid #ccc;padding-top:8px;font-weight:bold;font-size:16px}.f{margin-top:24px;text-align:center}</style></head><body>
<h1>${esc(s.settings.restaurant)}</h1><p>${esc(s.settings.address)}</p><p>${esc(s.settings.phone)}</p><p style="margin-top:12px">${t.billNo ? `Bill #${t.billNo}` : `Order #${t.no}`} · ${who} · ${fmtDateTime(t.closedAt ?? t.openedAt)}</p>
<table>${rows}<tr><td>Subtotal</td><td>${m(tot.subtotal)}</td></tr>${tot.discount ? `<tr><td>Discount</td><td>−${m(tot.discount)}</td></tr>` : ''}${tot.serviceCharge ? `<tr><td>Service charge</td><td>${m(tot.serviceCharge)}</td></tr>` : ''}<tr class="t"><td>Total</td><td>${m(tot.total)}</td></tr>${t.payments.map((p) => `<tr><td>${methodLabel(p.method)}</td><td>${m(p.amount)}</td></tr>`).join('')}</table>
<p class="f">Thank you for dining with us.</p></body></html>`
}
