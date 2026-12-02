import { useEffect, useRef } from 'react'
import { AppState, Platform } from 'react-native'
import * as Notifications from 'expo-notifications'
import { router } from 'expo-router'
import { decideApproval, getState, lowStock, me, readyToDeliver, useStore, type State } from '@resto/core'
import { viewsFor } from './session'

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
})

const APPROVAL = 'approval'

type Snap = { tickets: Set<string>; cancels: Set<string>; ready: Set<string>; requests: Set<string>; approvals: Set<string>; cash: Set<string>; low: Set<string> }

function snap(s: State): Snap {
  const lines = s.tabs.flatMap((t) => t.lines.map((l) => ({ t, l })))
  return {
    tickets: new Set(lines.filter(({ l }) => l.state === 'sent').map(({ l }) => l.id)),
    cancels: new Set(lines.filter(({ l }) => l.alert && !l.alert.acked).map(({ l }) => l.id)),
    ready: new Set(readyToDeliver(s).map((r) => r.line.id)),
    requests: new Set(s.tables.filter((t) => t.request && !t.request.acked).map((t) => `${t.id}:${t.request!.at}`)),
    approvals: new Set(s.approvals.filter((a) => a.status === 'pending').map((a) => a.id)),
    cash: new Set(s.notices.filter((n) => n.kind === 'cash').map((n) => n.id)),
    low: new Set(lowStock(s).map((i) => i.id)),
  }
}

const added = (a: Set<string>, b: Set<string>) => [...b].filter((x) => !a.has(x))

export async function askPermission() {
  const cur = await Notifications.getPermissionsAsync()
  if (cur.granted) return true
  const r = await Notifications.requestPermissionsAsync()
  return r.granted
}

function send(title: string, body: string, data: Record<string, string> = {}, category?: string) {
  Notifications.scheduleNotificationAsync({ content: { title, body, data, categoryIdentifier: category }, trigger: null }).catch(() => {})
}

export function useNotifications() {
  const s = useStore()
  const prev = useRef<Snap | null>(null)
  const person = me(s)
  useEffect(() => {
    if (!person) return
    askPermission().catch(() => {})
    if (Platform.OS !== 'web') {
      Notifications.setNotificationCategoryAsync(APPROVAL, [
        { identifier: 'approve', buttonTitle: 'Approve', options: { opensAppToForeground: false } },
        { identifier: 'reject', buttonTitle: 'Reject', options: { opensAppToForeground: false, isDestructive: true } },
      ]).catch(() => {})
    }
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const data = r.notification.request.content.data as Record<string, string>
      if (data.approval && (r.actionIdentifier === 'approve' || r.actionIdentifier === 'reject')) {
        decideApproval(data.approval, r.actionIdentifier === 'approve', 'Decided from a notification')
        return
      }
      if (data.href) router.push(data.href as never)
    })
    return () => sub.remove()
  }, [person?.id])
  useEffect(() => {
    const next = snap(s)
    const was = prev.current
    prev.current = next
    if (!was || !person || AppState.currentState === 'active') return
    const views = viewsFor(person.roles)
    const owner = person.roles.includes('master_admin')
    if (views.includes('kitchen')) {
      const n = added(was.tickets, next.tickets).length
      if (n) send('New ticket', `${n} new ${n === 1 ? 'item' : 'items'} for the kitchen.`, { href: '/kitchen' })
      if (added(was.cancels, next.cancels).length) send('Item cancelled', 'An item on a ticket was cancelled. Open the kitchen view to acknowledge it.', { href: '/kitchen' })
    }
    if (views.includes('waiter')) {
      const n = added(was.ready, next.ready).length
      if (n) send('Food is ready', `${n} ${n === 1 ? 'dish is' : 'dishes are'} ready to deliver.`, { href: '/waiter' })
      if (added(was.requests, next.requests).length) send('Guest request', 'A table is asking for something.', { href: '/waiter/requests' })
    }
    if (views.includes('admin')) {
      for (const id of added(was.approvals, next.approvals)) {
        const a = getState().approvals.find((x) => x.id === id)
        if (a) send('Approval needed', `${a.by}: ${a.title}`, { href: '/admin/approvals', approval: id }, owner ? APPROVAL : undefined)
      }
      if (added(was.cash, next.cash).length) send('Cash difference', 'A cash shift closed with a difference.', { href: '/admin/cash' })
      if (added(was.low, next.low).length) send('Stock running low', 'An item fell below its minimum.', { href: '/admin/stock' })
    }
  }, [s, person])
}
