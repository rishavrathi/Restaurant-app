import type { PayableCategory } from './types'

export const CATS: Record<PayableCategory, string> = { rent: 'Rent', utilities: 'Utilities', salaries: 'Salaries', supplier: 'Supplier', maintenance: 'Maintenance', marketing: 'Marketing', subscription: 'Subscription', other: 'Other' }

export const stateWord: Record<string, string> = { free: 'Free', reserved: 'Reserved', seated: 'Seated', ordered: 'Ordered', served: 'Served', bill_requested: 'Bill asked', paid: 'Paid', cleaning: 'Cleaning' }

export const stateToken: Record<string, string> = { free: 'status-free', reserved: 'status-reserved', seated: 'status-seated', ordered: 'status-ordered', served: 'status-ordered', bill_requested: 'status-bill', paid: 'success', cleaning: 'status-cleaning' }

export const TAGS: Record<string, [label: string, token: string]> = {
  void: ['Void', 'pop-rose'],
  discount: ['Discount', 'accent'],
  refund: ['Refund', 'pop-rose'],
  credit_note: ['Refund', 'pop-rose'],
  shift: ['Cash', 'ink'],
  clearance: ['Clearance', 'pop-mint'],
  reprint: ['Reprint', 'pop-lilac'],
  menu: ['Menu', 'pop-butter'],
  stock: ['Stock', 'pop-sky'],
  person: ['People', 'pop-lilac'],
  approval: ['Approval', 'pop-mint'],
  payment: ['Payment', 'pop-mint'],
  payable: ['To pay', 'pop-butter'],
  receivable: ['Collect', 'pop-sky'],
  table: ['Floor', 'pop-sky'],
  order: ['Order', 'accent'],
  settings: ['Settings', 'ink'],
  guest: ['Guest', 'metallic'],
  po: ['Purchase', 'pop-sky'],
  session: ['Sign-in', 'surface-3'],
  kitchen: ['Kitchen', 'pop-butter'],
}

export function tagFor(action: string): [label: string, token: string] {
  const [verb = '', rest] = action.split('.')
  const key = rest === 'void' || verb.includes('void') ? 'void' : rest === 'discount' || verb === 'discount' ? 'discount' : rest === 'reprint' ? 'reprint' : rest === 'credit_note' || verb === 'refund' ? 'refund' : verb === 'item' ? 'void' : verb
  return TAGS[key] ?? [verb, 'surface-3']
}

export const payTone: Record<'qr' | 'cash' | 'card' | 'credit', string> = { qr: 'pop-rose', cash: 'pop-sky', card: 'pop-mint', credit: 'pop-butter' }
