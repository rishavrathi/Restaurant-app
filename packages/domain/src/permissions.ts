export const roles = ['owner', 'manager', 'host', 'cashier', 'waiter', 'kitchen', 'storekeeper'] as const
export type Role = (typeof roles)[number]
export type Actor = Role | 'guest'

export type Access =
  | 'full'
  | 'full_logged'
  | 'limited'
  | 'request'
  | 'none'
  | 'own_shift'
  | 'counter_only'
  | 'own_tables'
  | 'masked'
  | 'own_only'
  | 'codes_only'
  | 'with_session'
  | 'blind_count'
  | 'waste_only'
  | 'schedule_only'

export const capabilities = [
  'view_sales',
  'view_costs',
  'seat_table',
  'take_orders',
  'approve_qr_orders',
  'apply_discounts',
  'void_before_prep',
  'void_after_prep',
  'edit_settled_bill',
  'reprint_bill',
  'edit_menu',
  'mark_unavailable',
  'view_guest_contact',
  'export_guests',
  'inventory',
  'manage_staff',
  'cash_drawer',
  'configure_outlet',
] as const
export type Capability = (typeof capabilities)[number]

const row = (o: Access, m: Access, h: Access, c: Access, w: Access, k: Access, s: Access, g: Access) =>
  ({ owner: o, manager: m, host: h, cashier: c, waiter: w, kitchen: k, storekeeper: s, guest: g }) as const

export const defaultPermissions: Readonly<Record<Capability, Readonly<Record<Actor, Access>>>> = {
  view_sales: row('full', 'limited', 'none', 'own_shift', 'none', 'none', 'none', 'none'),
  view_costs: row('full', 'limited', 'none', 'none', 'none', 'none', 'limited', 'none'),
  seat_table: row('full', 'full', 'full', 'none', 'full', 'none', 'none', 'none'),
  take_orders: row('full', 'full', 'full', 'counter_only', 'full', 'none', 'none', 'with_session'),
  approve_qr_orders: row('full', 'full', 'full', 'none', 'own_tables', 'none', 'none', 'none'),
  apply_discounts: row('full', 'limited', 'none', 'limited', 'request', 'none', 'none', 'codes_only'),
  void_before_prep: row('full', 'full', 'none', 'full', 'request', 'none', 'none', 'none'),
  void_after_prep: row('full', 'request', 'none', 'none', 'none', 'none', 'none', 'none'),
  edit_settled_bill: row('full_logged', 'none', 'none', 'none', 'none', 'none', 'none', 'none'),
  reprint_bill: row('full', 'full', 'none', 'limited', 'none', 'none', 'none', 'none'),
  edit_menu: row('full', 'request', 'none', 'none', 'none', 'none', 'none', 'none'),
  mark_unavailable: row('full', 'full', 'full', 'none', 'none', 'full', 'none', 'none'),
  view_guest_contact: row('full', 'full', 'limited', 'masked', 'none', 'none', 'none', 'own_only'),
  export_guests: row('full', 'none', 'none', 'none', 'none', 'none', 'none', 'none'),
  inventory: row('full', 'limited', 'none', 'none', 'none', 'waste_only', 'full', 'none'),
  manage_staff: row('full', 'schedule_only', 'none', 'none', 'none', 'none', 'none', 'none'),
  cash_drawer: row('full', 'full', 'none', 'blind_count', 'none', 'none', 'none', 'none'),
  configure_outlet: row('full', 'none', 'none', 'none', 'none', 'none', 'none', 'none'),
}

export function accessFor(held: readonly Role[], cap: Capability, table = defaultPermissions): Access {
  const order: Access[] = ['full_logged', 'full', 'limited', 'request']
  const levels = held.map((r) => table[cap][r])
  return order.find((a) => levels.includes(a)) ?? levels.find((a) => a !== 'none') ?? 'none'
}
