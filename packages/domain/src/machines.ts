type Machine<S extends string> = Readonly<Record<S, readonly S[]>>

export const tableStates = ['free', 'reserved', 'seated', 'ordered', 'served', 'bill_requested', 'paid', 'cleaning'] as const
export type TableState = (typeof tableStates)[number]
export const tableMachine: Machine<TableState> = {
  free: ['reserved', 'seated'],
  reserved: ['seated', 'free'],
  seated: ['ordered', 'bill_requested', 'free'],
  ordered: ['served', 'bill_requested'],
  served: ['ordered', 'bill_requested'],
  bill_requested: ['paid', 'ordered', 'served'],
  paid: ['cleaning'],
  cleaning: ['free'],
}

export const orderItemStates = ['draft', 'pending_approval', 'rejected', 'held', 'sent', 'preparing', 'ready', 'served', 'voided'] as const
export type OrderItemState = (typeof orderItemStates)[number]
export const orderItemMachine: Machine<OrderItemState> = {
  draft: ['pending_approval', 'held', 'sent'],
  pending_approval: ['held', 'sent', 'rejected'],
  rejected: [],
  held: ['sent', 'voided'],
  sent: ['preparing', 'voided'],
  preparing: ['ready', 'voided'],
  ready: ['served', 'voided'],
  served: ['voided'],
  voided: [],
}
export const preparedStates: readonly OrderItemState[] = ['preparing', 'ready', 'served']

export const billStates = ['open', 'requested', 'partially_paid', 'paid', 'synced'] as const
export type BillState = (typeof billStates)[number]
export const billMachine: Machine<BillState> = {
  open: ['requested', 'partially_paid', 'paid'],
  requested: ['open', 'partially_paid', 'paid'],
  partially_paid: ['paid'],
  paid: ['synced'],
  synced: [],
}

export const reservationStates = ['requested', 'confirmed', 'reminded', 'arrived', 'seated', 'cancelled', 'no_show'] as const
export type ReservationState = (typeof reservationStates)[number]
export const reservationMachine: Machine<ReservationState> = {
  requested: ['confirmed', 'cancelled'],
  confirmed: ['reminded', 'arrived', 'cancelled', 'no_show'],
  reminded: ['arrived', 'cancelled', 'no_show'],
  arrived: ['seated'],
  seated: [],
  cancelled: [],
  no_show: [],
}

export const waitlistStates = ['joined', 'notified', 'seated', 'left', 'expired'] as const
export type WaitlistState = (typeof waitlistStates)[number]
export const waitlistMachine: Machine<WaitlistState> = {
  joined: ['notified', 'seated', 'left'],
  notified: ['seated', 'expired', 'left'],
  seated: [],
  left: [],
  expired: [],
}

export const preorderStates = ['placed', 'accepted', 'scheduled', 'fired', 'ready', 'collected', 'seated', 'rejected', 'cancelled'] as const
export type PreorderState = (typeof preorderStates)[number]
export const preorderMachine: Machine<PreorderState> = {
  placed: ['accepted', 'rejected'],
  accepted: ['scheduled', 'cancelled'],
  scheduled: ['fired', 'cancelled'],
  fired: ['ready'],
  ready: ['collected', 'seated'],
  collected: [],
  seated: [],
  rejected: [],
  cancelled: [],
}

export const canTransition = <S extends string>(m: Machine<S>, from: S, to: S) => m[from].includes(to)

export function assertTransition<S extends string>(m: Machine<S>, from: S, to: S) {
  if (!canTransition(m, from, to)) throw new Error(`illegal transition ${from} -> ${to}`)
}

export const fireTime = (target: Date, prepMinutes: readonly number[]) =>
  new Date(target.getTime() - Math.max(0, ...prepMinutes) * 60_000)
