'use client'

import { useState } from 'react'
import { Check, X, Percent, Ban, Undo2 } from 'lucide-react'
import { useStore, money, isOwner, me, decideApproval } from '@/lib/store'
import { since, fmtDateTime } from '@/lib/format'
import { PageHead, Card, Button, Status, Empty, Tabs, ConfirmDialog, toast, tone } from '@/components/ui'
import type { Approval } from '@/lib/types'

const KIND = { discount: { icon: <Percent />, word: 'Discount', cls: 't-accent' }, void: { icon: <Ban />, word: 'Void', cls: 't-danger' }, refund: { icon: <Undo2 />, word: 'Refund', cls: 't-lilac' } }
const ST: Record<Approval['status'], [string, string]> = { pending: ['Waiting', tone.butter], approved: ['Approved', tone.success], rejected: ['Rejected', tone.danger] }

export default function Approvals() {
  const s = useStore()
  const owner = isOwner(s)
  const person = me(s)!
  const [view, setView] = useState<'pending' | 'history'>('pending')
  const [reject, setReject] = useState<Approval | null>(null)
  const mine = owner ? s.approvals : s.approvals.filter((a) => a.by === person.name)
  const pending = mine.filter((a) => a.status === 'pending')
  const history = mine.filter((a) => a.status !== 'pending')

  return (
    <div className="a-page">
      <PageHead
        title="Approvals"
        sub={owner ? `Admins ask here when a discount is over the ${s.settings.discountLimitBps / 100}% limit, a void comes after cooking starts, or a paid bill needs a refund.` : 'Requests you sent to the owner, and what they decided.'}
      />
      <Tabs label="Approvals" value={view} onChange={setView} items={[{ value: 'pending', label: 'Waiting', count: pending.length }, { value: 'history', label: 'Decided', count: history.length }]} />

      {view === 'pending' ? (
        pending.length === 0 ? (
          <div className="a-card">
            <Empty icon={<Check />} title="Nothing waits for a decision." body={owner ? 'New requests arrive here and by email the moment an admin sends one.' : 'When you ask for something above your limit, it shows here until the owner decides.'} />
          </div>
        ) : (
          <div className="a-grid">
            {pending.map((a) => (
              <div key={a.id} className="a-span-6">
                <Card>
                  <div className="a-row" style={{ alignItems: 'flex-start' }}>
                    <span className={`a-ico-disc ${KIND[a.kind].cls}`}>{KIND[a.kind].icon}</span>
                    <div className="a-cell-main a-grow">
                      <strong style={{ fontSize: 16, lineHeight: '24px' }}>{a.title}</strong>
                      <span>
                        {a.by} · {since(a.at)}
                      </span>
                    </div>
                    {a.amount > 0 && <span className="a-num a-strong" style={{ fontSize: 16 }}>{money(s, a.amount)}</span>}
                  </div>
                  <dl className="a-kv">
                    <dt>Reason</dt>
                    <dd>“{a.reason}”</dd>
                    <dt>Details</dt>
                    <dd>{a.detail}</dd>
                  </dl>
                  {owner ? (
                    <div className="a-row" style={{ justifyContent: 'flex-end' }}>
                      <Button variant="ghost" icon={<X />} onClick={() => setReject(a)}>
                        Reject
                      </Button>
                      <Button variant="ink" icon={<Check />} onClick={() => { decideApproval(a.id, true); toast(`${KIND[a.kind].word} approved. ${a.by.split(' ')[0]} can see it.`) }}>
                        Approve
                      </Button>
                    </div>
                  ) : (
                    <div className="a-row">
                      <Status c={tone.butter} live>Waiting for the owner</Status>
                    </div>
                  )}
                </Card>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="a-card is-flush">
          {history.length === 0 ? (
            <Empty title="No decisions yet." />
          ) : (
            <div className="a-table-wrap">
              <table className="a-table">
                <thead>
                  <tr>
                    <th>Request</th>
                    <th>Asked by</th>
                    <th>Reason</th>
                    <th>Decision</th>
                    <th>When</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <div className="a-cell-main">
                          <strong>{a.title}</strong>
                          <span>{KIND[a.kind].word}</span>
                        </div>
                      </td>
                      <td>{a.by}</td>
                      <td className="a-muted">{a.reason}</td>
                      <td>
                        <Status c={ST[a.status][1]}>{ST[a.status][0]}</Status>
                      </td>
                      <td className="a-muted a-num">{a.decidedAt ? fmtDateTime(a.decidedAt) : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={!!reject}
        onClose={() => setReject(null)}
        title={`Reject “${reject?.title}”?`}
        body={`${reject?.by.split(' ')[0]} sees your note. Nothing on the bill changes.`}
        confirm="Reject request"
        danger
        reasonLabel="Note for the admin"
        onConfirm={(note) => {
          if (!reject) return
          decideApproval(reject.id, false, note)
          toast('Request rejected.')
        }}
      />
    </div>
  )
}
