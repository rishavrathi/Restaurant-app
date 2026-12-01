import { sql } from 'drizzle-orm'
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { billStates, orderItemStates, roles, tableStates } from '@resto/domain'

const id = () => uuid('id').primaryKey()
const tenantId = () => uuid('tenant_id').notNull().references(() => tenants.id)
const outletId = () => uuid('outlet_id').notNull().references(() => outlets.id)
const money = (name: string) => bigint(name, { mode: 'number' })
const at = (name: string) => timestamp(name, { withTimezone: true })
const createdAt = () => at('created_at').notNull().defaultNow()

export const roleEnum = pgEnum('role', roles)
export const tableStateEnum = pgEnum('table_state', tableStates)
export const orderItemStateEnum = pgEnum('order_item_state', orderItemStates)
export const billStateEnum = pgEnum('bill_state', billStates)
export const billKindEnum = pgEnum('bill_kind', ['bill', 'credit_note'])
export const orderKindEnum = pgEnum('order_kind', ['dine_in', 'counter', 'takeaway', 'phone'])
export const deviceModeEnum = pgEnum('device_mode', ['host', 'cashier', 'inventory', 'waiter', 'kitchen', 'owner'])
export const stationKindEnum = pgEnum('station_kind', ['kitchen', 'bar'])
export const guestLinkStatusEnum = pgEnum('guest_link_status', ['pending', 'linked', 'blocked'])
export const paymentMethodEnum = pgEnum('payment_method', ['cash', 'qr', 'card', 'credit'])
export const paymentStatusEnum = pgEnum('payment_status', ['pending', 'confirmed', 'failed'])
export const approvalStatusEnum = pgEnum('approval_status', ['pending', 'approved', 'rejected', 'expired'])
export const dietEnum = pgEnum('diet', ['veg', 'non_veg', 'egg'])

export const tenants = pgTable('tenants', {
  id: id(),
  name: text().notNull(),
  theme: jsonb().notNull().default({}),
  createdAt: createdAt(),
})

export const outlets = pgTable('outlets', {
  id: id(),
  tenantId: tenantId(),
  name: text().notNull(),
  timezone: text().notNull(),
  currency: text().notNull().default('NPR'),
  config: jsonb().notNull().default({}),
  createdAt: createdAt(),
})

export const users = pgTable(
  'users',
  {
    id: id(),
    tenantId: tenantId(),
    name: text().notNull(),
    phone: text(),
    pinHash: text(),
    active: boolean().notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex().on(t.tenantId, t.phone)],
)

export const userRoles = pgTable(
  'user_roles',
  {
    tenantId: tenantId(),
    userId: uuid().notNull().references(() => users.id),
    outletId: outletId(),
    role: roleEnum().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.outletId, t.role] })],
)

export const devices = pgTable('devices', {
  id: id(),
  tenantId: tenantId(),
  outletId: outletId(),
  name: text().notNull(),
  mode: deviceModeEnum().notNull(),
  revokedAt: at('revoked_at'),
  createdAt: createdAt(),
})

export const staffSessions = pgTable(
  'staff_sessions',
  {
    id: id(),
    tenantId: tenantId(),
    userId: uuid().notNull().references(() => users.id),
    deviceId: uuid().notNull().references(() => devices.id),
    tokenHash: text().notNull().unique(),
    createdAt: createdAt(),
    revokedAt: at('revoked_at'),
  },
  (t) => [index().on(t.userId)],
)

export const areas = pgTable('areas', {
  id: id(),
  tenantId: tenantId(),
  outletId: outletId(),
  name: text().notNull(),
  sort: integer().notNull().default(0),
})

export const tables = pgTable(
  'tables',
  {
    id: id(),
    tenantId: tenantId(),
    outletId: outletId(),
    areaId: uuid().notNull().references(() => areas.id),
    label: text().notNull(),
    seats: smallint().notNull(),
    qrToken: text().notNull().unique(),
    state: tableStateEnum().notNull().default('free'),
    layout: jsonb().notNull().default({}),
  },
  (t) => [uniqueIndex().on(t.outletId, t.label)],
)

export const tableSessions = pgTable(
  'table_sessions',
  {
    id: id(),
    tenantId: tenantId(),
    outletId: outletId(),
    tableId: uuid().notNull().references(() => tables.id),
    partySize: smallint().notNull(),
    code: text().notNull(),
    waiterId: uuid().references(() => users.id),
    openedBy: uuid().notNull().references(() => users.id),
    openedAt: at('opened_at').notNull().defaultNow(),
    closedAt: at('closed_at'),
  },
  (t) => [
    uniqueIndex('one_open_session_per_table').on(t.tableId).where(sql`closed_at is null`),
    uniqueIndex('open_session_code_unique').on(t.outletId, t.code).where(sql`closed_at is null`),
  ],
)

export const guestDeviceLinks = pgTable(
  'guest_device_links',
  {
    id: id(),
    tenantId: tenantId(),
    sessionId: uuid().notNull().references(() => tableSessions.id),
    deviceKey: text().notNull(),
    deviceLabel: text(),
    status: guestLinkStatusEnum().notNull().default('pending'),
    failedAttempts: smallint().notNull().default(0),
    approvedBy: uuid().references(() => users.id),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex().on(t.sessionId, t.deviceKey)],
)

export const stations = pgTable('stations', {
  id: id(),
  tenantId: tenantId(),
  outletId: outletId(),
  name: text().notNull(),
  kind: stationKindEnum().notNull(),
})

export const menuCategories = pgTable('menu_categories', {
  id: id(),
  tenantId: tenantId(),
  outletId: outletId(),
  name: text().notNull(),
  sort: integer().notNull().default(0),
})

export const menuItems = pgTable(
  'menu_items',
  {
    id: id(),
    tenantId: tenantId(),
    outletId: outletId(),
    categoryId: uuid().notNull().references(() => menuCategories.id),
    stationId: uuid().notNull().references(() => stations.id),
    name: text().notNull(),
    description: text(),
    price: money('price').notNull(),
    diet: dietEnum(),
    spice: smallint(),
    prepMinutes: smallint().notNull().default(10),
    available: boolean().notNull().default(true),
    sort: integer().notNull().default(0),
    archivedAt: at('archived_at'),
  },
  (t) => [index().on(t.categoryId)],
)

export const modifierGroups = pgTable('modifier_groups', {
  id: id(),
  tenantId: tenantId(),
  outletId: outletId(),
  name: text().notNull(),
  minSelect: smallint().notNull().default(0),
  maxSelect: smallint().notNull().default(1),
})

export const modifiers = pgTable('modifiers', {
  id: id(),
  tenantId: tenantId(),
  groupId: uuid().notNull().references(() => modifierGroups.id),
  name: text().notNull(),
  priceDelta: money('price_delta').notNull().default(0),
  available: boolean().notNull().default(true),
})

export const menuItemModifierGroups = pgTable(
  'menu_item_modifier_groups',
  {
    itemId: uuid().notNull().references(() => menuItems.id),
    groupId: uuid().notNull().references(() => modifierGroups.id),
    sort: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.itemId, t.groupId] })],
)

export const orders = pgTable(
  'orders',
  {
    id: id(),
    tenantId: tenantId(),
    outletId: outletId(),
    sessionId: uuid().references(() => tableSessions.id),
    kind: orderKindEnum().notNull(),
    placedByUser: uuid().references(() => users.id),
    placedByGuest: uuid().references(() => guestDeviceLinks.id),
    deviceId: uuid().references(() => devices.id),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.sessionId)],
)

export const bills = pgTable(
  'bills',
  {
    id: id(),
    tenantId: tenantId(),
    outletId: outletId(),
    sessionId: uuid().references(() => tableSessions.id),
    kind: billKindEnum().notNull().default('bill'),
    creditsBillId: uuid(),
    fiscalYear: text(),
    number: text(),
    state: billStateEnum().notNull().default('open'),
    subtotal: money('subtotal').notNull().default(0),
    discount: money('discount').notNull().default(0),
    serviceCharge: money('service_charge').notNull().default(0),
    tax: money('tax').notNull().default(0),
    rounding: money('rounding').notNull().default(0),
    total: money('total').notNull().default(0),
    customerName: text(),
    customerTaxId: text(),
    createdAt: createdAt(),
    paidAt: at('paid_at'),
  },
  (t) => [uniqueIndex().on(t.outletId, t.fiscalYear, t.number), index().on(t.sessionId)],
)

export const orderItems = pgTable(
  'order_items',
  {
    id: id(),
    tenantId: tenantId(),
    orderId: uuid().notNull().references(() => orders.id),
    menuItemId: uuid().notNull().references(() => menuItems.id),
    stationId: uuid().notNull().references(() => stations.id),
    billId: uuid().references(() => bills.id),
    name: text().notNull(),
    unitPrice: money('unit_price').notNull(),
    qty: smallint().notNull(),
    modifiers: jsonb().notNull().default([]),
    seat: smallint(),
    course: smallint().notNull().default(1),
    note: text(),
    state: orderItemStateEnum().notNull(),
    originUser: uuid().references(() => users.id),
    originGuest: uuid().references(() => guestDeviceLinks.id),
    voidReason: text(),
    createdAt: createdAt(),
    updatedAt: at('updated_at').notNull().defaultNow(),
  },
  (t) => [index().on(t.orderId), index().on(t.stationId, t.state), index().on(t.billId)],
)

export const billLines = pgTable(
  'bill_lines',
  {
    id: id(),
    tenantId: tenantId(),
    billId: uuid().notNull().references(() => bills.id),
    orderItemId: uuid().references(() => orderItems.id),
    name: text().notNull(),
    qty: smallint().notNull(),
    unitPrice: money('unit_price').notNull(),
    amount: money('amount').notNull(),
    originLabel: text(),
  },
  (t) => [index().on(t.billId)],
)

export const shifts = pgTable('shifts', {
  id: id(),
  tenantId: tenantId(),
  outletId: outletId(),
  userId: uuid().notNull().references(() => users.id),
  deviceId: uuid().notNull().references(() => devices.id),
  openingCash: money('opening_cash').notNull(),
  expected: jsonb(),
  counted: jsonb(),
  openedAt: at('opened_at').notNull().defaultNow(),
  closedAt: at('closed_at'),
})

export const payments = pgTable(
  'payments',
  {
    id: id(),
    tenantId: tenantId(),
    billId: uuid().notNull().references(() => bills.id),
    shiftId: uuid().references(() => shifts.id),
    method: paymentMethodEnum().notNull(),
    amount: money('amount').notNull(),
    status: paymentStatusEnum().notNull().default('pending'),
    reference: text(),
    takenBy: uuid().references(() => users.id),
    createdAt: createdAt(),
    confirmedAt: at('confirmed_at'),
  },
  (t) => [index().on(t.billId)],
)

export const approvalRequests = pgTable(
  'approval_requests',
  {
    id: id(),
    tenantId: tenantId(),
    outletId: outletId(),
    action: text().notNull(),
    payload: jsonb().notNull(),
    reason: text().notNull(),
    requestedBy: uuid().notNull().references(() => users.id),
    status: approvalStatusEnum().notNull().default('pending'),
    resolvedBy: uuid().references(() => users.id),
    resolvedAt: at('resolved_at'),
    createdAt: createdAt(),
  },
  (t) => [index().on(t.outletId, t.status)],
)

export const events = pgTable(
  'events',
  {
    id: uuid().primaryKey(),
    tenantId: tenantId(),
    outletId: uuid().references(() => outlets.id),
    type: text().notNull(),
    aggregate: text().notNull(),
    aggregateId: uuid().notNull(),
    payload: jsonb().notNull(),
    sensitive: boolean().notNull().default(false),
    actorUser: uuid().references(() => users.id),
    actorRole: roleEnum(),
    actorGuest: uuid().references(() => guestDeviceLinks.id),
    deviceId: uuid().references(() => devices.id),
    reason: text(),
    occurredAt: at('occurred_at').notNull(),
    recordedAt: at('recorded_at').notNull().defaultNow(),
  },
  (t) => [
    index().on(t.aggregate, t.aggregateId),
    index().on(t.outletId, t.occurredAt),
    index('sensitive_events').on(t.tenantId, t.occurredAt).where(sql`sensitive`),
  ],
)
