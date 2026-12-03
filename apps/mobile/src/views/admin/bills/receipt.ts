import { channelLabel, fmtDateTime, methodLabel, money, tabTotals } from '@resto/core'
import type { State, Tab } from '@resto/core'

const esc = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const MARK = `<svg width="44" height="44" viewBox="0 0 100 100"><circle cx="50" cy="50" r="30" fill="#FFF2BA"/><rect x="42" y="42" width="16" height="16" fill="#0F3C65"/><rect x="56" y="47" width="32" height="6" fill="#0F3C65"/></svg>`

const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
body{width:320px;margin:20px auto;font-family:-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#171716;font-size:13px;line-height:1.45;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.num{font-variant-numeric:tabular-nums}
.head{background:#0F3C65;color:#FFF2BA;border-radius:16px 16px 0 0;padding:20px 20px 18px;display:flex;gap:14px;align-items:center}
.head h1{font-family:Georgia,"Times New Roman",serif;font-weight:600;font-size:26px;letter-spacing:-.6px;line-height:1.05}
.head p{font-size:11px;opacity:.78;margin-top:4px}
.sheet{border:1px solid #E4E2DC;border-top:0;border-radius:0 0 16px 16px;padding:18px 20px 22px}
.eyebrow{font-size:10px;font-weight:600;letter-spacing:1.2px;text-transform:uppercase;color:#7A776F}
.meta{display:grid;grid-template-columns:1fr 1fr;gap:12px 16px;padding-bottom:16px;border-bottom:1px solid #E4E2DC}
.meta b{display:block;font-weight:600;font-size:14px;margin-top:2px}
.items{width:100%;border-collapse:collapse;margin:8px 0 4px}
.items td{padding:9px 0;border-bottom:1px solid #EFEDE8;vertical-align:top}
.items tr:last-child td{border-bottom:0}
.q{width:30px;color:#7A776F}
.items small{display:block;color:#7A776F;font-size:11px;margin-top:1px}
.r{text-align:right;white-space:nowrap;padding-left:12px}
.tear{position:relative;height:22px;margin:6px -20px}
.tear:before{content:"";position:absolute;left:18px;right:18px;top:10px;border-top:2px dashed #D3D0C8}
.tear i{position:absolute;top:0;width:22px;height:22px;border-radius:50%;background:#fff;border:1px solid #E4E2DC}
.tear i:first-child{left:-12px}.tear i:last-child{right:-12px}
.sum{width:100%;border-collapse:collapse}
.sum td{padding:4px 0;color:#4A4842}
.total{margin-top:10px;background:#FFF2BA;border-radius:12px;padding:14px 16px;display:flex;justify-content:space-between;align-items:baseline;color:#0F2236}
.total span{font-size:12px;font-weight:600;letter-spacing:1.2px;text-transform:uppercase}
.total b{font-family:Georgia,"Times New Roman",serif;font-size:28px;letter-spacing:-.6px}
.paid{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
.paid span{border:1px solid #E4E2DC;border-radius:999px;padding:4px 10px;font-size:11px}
.foot{text-align:center;margin-top:20px}
.foot p{font-family:Georgia,"Times New Roman",serif;font-style:italic;font-size:17px;color:#0F3C65}
.foot small{display:block;margin-top:6px;color:#7A776F;font-size:10px}
`

export function receiptHtml(s: State, t: Tab) {
  const tot = tabTotals(s, t)
  const m = (n: number) => money(s, n)
  const live = t.lines.filter((l) => l.state !== 'voided')
  const rows = live.map((l) => `<tr><td class="q num">${l.qty}×</td><td>${esc(l.name)}${l.mods ? `<small>${esc(l.mods)}</small>` : ''}</td><td class="r num">${m(l.price * l.qty)}</td></tr>`).join('')
  const who = t.tableLabel ? `Table ${esc(t.tableLabel)}` : esc(t.name || channelLabel(t.channel))
  const credit = t.kind === 'credit_note'
  const row = (label: string, v: string) => `<tr><td>${label}</td><td class="r num">${v}</td></tr>`
  const sums = [
    row('Subtotal', m(tot.subtotal)),
    tot.discount ? row('Discount', `−${m(tot.discount)}`) : '',
    tot.serviceCharge ? row('Service charge', m(tot.serviceCharge)) : '',
    tot.tax ? row('Tax', m(tot.tax)) : '',
    tot.rounding ? row('Rounding', m(tot.rounding)) : '',
  ].join('')
  const paid = t.payments.map((p) => `<span class="num">${esc(methodLabel(p.method))} · ${m(p.amount)}</span>`).join('')
  return `<!doctype html><html><head><meta charset="utf-8"><title>${credit ? 'Credit note' : 'Bill'} ${t.billNo ?? t.no}</title><style>${CSS}</style></head><body>
<div class="head">${MARK}<div><h1>${esc(s.settings.restaurant)}</h1><p>${esc(s.settings.address)}</p><p>${esc(s.settings.phone)}</p></div></div>
<div class="sheet">
<div class="meta">
<div><div class="eyebrow">${credit ? 'Credit note' : t.billNo ? 'Bill' : 'Order'}</div><b class="num">#${t.billNo ?? t.no}</b></div>
<div><div class="eyebrow">For</div><b>${who}</b></div>
<div><div class="eyebrow">Date</div><b class="num">${fmtDateTime(t.closedAt ?? t.openedAt)}</b></div>
<div><div class="eyebrow">Items</div><b class="num">${tot.items}${t.guests ? ` · ${t.guests} ${t.guests === 1 ? 'guest' : 'guests'}` : ''}</b></div>
</div>
<table class="items">${rows}</table>
<div class="tear"><i></i><i></i></div>
<table class="sum">${sums}</table>
<div class="total"><span>${credit ? 'Refund' : 'Total'}</span><b class="num">${m(tot.total)}</b></div>
${paid ? `<div class="paid">${paid}</div>` : ''}
<div class="foot"><p>Thank you for eating with us.</p><small>${t.pointsPosted ? `${t.pointsPosted} points added to your Puzzles card · ` : ''}Keep this bill for returns and refunds.</small></div>
</div></body></html>`
}
