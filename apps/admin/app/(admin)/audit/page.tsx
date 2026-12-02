'use client'

import { useMemo, useState } from 'react'
import { Search, Download, ScrollText } from 'lucide-react'
import { useStore, isOwner, me, roleLabel } from '@resto/core'
import { downloadCsv } from '@/lib/csv'
import { fmtDateTime } from '@resto/core'
import { PageHead, Button, Empty } from '@/components/ui'
import { ActionTag } from '@/components/bits'

const GROUPS: Record<string, string> = { void: 'Voids', discount: 'Discounts', refund: 'Refunds', bill: 'Bills', payment: 'Payments', shift: 'Cash shifts', clearance: 'Clearance', approval: 'Approvals', person: 'People', menu: 'Menu', stock: 'Stock', po: 'Purchasing', payable: 'To pay', receivable: 'To collect', table: 'Floor', order: 'Orders', settings: 'Settings', guest: 'Guests', session: 'Sign-ins' }
const PAGE = 50

export default function Audit() {
  const s = useStore()
  const owner = isOwner(s)
  const self = me(s)!
  const [q, setQ] = useState('')
  const [who, setWho] = useState('all')
  const [group, setGroup] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [shown, setShown] = useState(PAGE)
  const actors = [...new Set(s.events.map((e) => e.actor))]

  const list = useMemo(
    () =>
      s.events.filter((e) => {
        if (!owner && e.actor !== self.name) return false
        if (who !== 'all' && e.actor !== who) return false
        const g = e.action.split('.')[0]
        if (group !== 'all' && !(g === group || e.action.includes(group))) return false
        if (from && e.at.slice(0, 10) < from) return false
        if (to && e.at.slice(0, 10) > to) return false
        return !q || `${e.target} ${e.detail ?? ''} ${e.reason ?? ''} ${e.action}`.toLowerCase().includes(q.toLowerCase())
      }),
    [s.events, owner, self.name, who, group, from, to, q],
  )

  return (
    <div className="a-page">
      <PageHead
        title="Audit log"
        sub={owner ? 'Every sensitive action at Puzzles: who did it, on which device, when and why. Entries can never be edited or removed.' : 'Your own actions. The owner sees everyone’s.'}
        actions={
          owner && (
            <Button icon={<Download />} onClick={() => downloadCsv('puzzles-audit.csv', [['When', 'Who', 'Role', 'Action', 'Target', 'Detail', 'Reason', 'Device'], ...list.map((e) => [e.at, e.actor, e.role === 'system' ? 'System' : roleLabel(e.role), e.action, e.target, e.detail ?? '', e.reason ?? '', e.device])])}>
              Export CSV
            </Button>
          )
        }
      />
      <div className="a-toolbar">
        <div className="a-search">
          <Search aria-hidden="true" />
          <input className="a-input" placeholder="Search the log" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the log" />
        </div>
        {owner && (
          <select className="a-select" value={who} onChange={(e) => setWho(e.target.value)} aria-label="Person">
            <option value="all">Everyone</option>
            {actors.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        )}
        <select className="a-select" value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Action">
          <option value="all">Every action</option>
          {Object.entries(GROUPS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <input className="a-input" type="date" style={{ width: 'auto' }} value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
        <span className="a-muted">to</span>
        <input className="a-input" type="date" style={{ width: 'auto' }} value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
      </div>

      <div className="a-card is-flush">
        {list.length === 0 ? (
          <Empty icon={<ScrollText />} title="No entries match." body="Try a wider date range or clear the filters." />
        ) : (
          <div className="a-table-wrap">
            <table className="a-table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Action</th>
                  <th>What</th>
                  <th>Who</th>
                  <th>Device</th>
                </tr>
              </thead>
              <tbody>
                {list.slice(0, shown).map((e) => (
                  <tr key={e.id}>
                    <td className="a-muted a-num is-tight">{fmtDateTime(e.at)}</td>
                    <td className="is-tight">
                      <ActionTag action={e.action} />
                    </td>
                    <td>
                      <div className="a-cell-main">
                        <strong>
                          {e.target}
                          {e.detail && <span className="a-muted" style={{ fontWeight: 400 }}> · {e.detail}</span>}
                        </strong>
                        {e.reason && <span>Reason: {e.reason}</span>}
                      </div>
                    </td>
                    <td>
                      <div className="a-cell-main">
                        <span style={{ color: 'var(--ink)', fontSize: 14 }}>{e.actor}</span>
                        <span>{e.role === 'system' ? 'System' : roleLabel(e.role)}</span>
                      </div>
                    </td>
                    <td className="a-muted is-tight">{e.device}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {list.length > shown && (
          <div className="a-card-foot" style={{ padding: '16px 24px', boxShadow: 'inset 0 1px 0 var(--line)', display: 'flex', justifyContent: 'center' }}>
            <Button variant="ghost" onClick={() => setShown((n) => n + PAGE)}>
              Show {Math.min(PAGE, list.length - shown)} more of {list.length - shown}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
