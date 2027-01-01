import { queryOptions } from '@tanstack/react-query'
import { api } from '../api'
import { spacedNumber } from '../format'
import type { Line } from './billing'

export interface InvoiceSummary {
  id: string
  room: string
  name: string
  month: string
  dueOn: string
  sentAt: string | null
  total: number
  paid: number
  /** Never below zero. */
  left: number
}

export interface Invoice extends InvoiceSummary {
  phone: string
  /** Opens the page of the tenant. */
  token: string | null
  /** The text to send, with {link} where the address goes. */
  message: string
  createdAt: string
  voidedAt: string | null
  /** The bill that took its place. */
  replacedBy: string | null
  lines: Line[]
  /** Earlier bills of the same tenant that are collected together with this one. */
  older: { id: string; month: string; left: number }[]
  payments: Payment[]
}

export interface Payment {
  id: string
  amount: number
  method: 'cash' | 'transfer' | 'deposit'
  paidOn: string
  isUndone: boolean
}

export const invoicesQuery = (month: string) =>
  queryOptions({
    queryKey: ['invoices', 'month', month],
    queryFn: () => api<InvoiceSummary[]>('GET', `/invoices/month/${month}`),
  })

/** Of every month. */
export const unpaidQuery = queryOptions({
  queryKey: ['invoices', 'unpaid'],
  queryFn: () => api<InvoiceSummary[]>('GET', '/invoices/unpaid'),
})

export const roomInvoicesQuery = (roomId: string) =>
  queryOptions({
    queryKey: ['invoices', 'room', roomId],
    queryFn: () => api<InvoiceSummary[]>('GET', `/invoices/room/${roomId}`),
  })

export const invoiceQuery = (id: string) =>
  queryOptions({ queryKey: ['invoices', id], queryFn: () => api<Invoice>('GET', `/invoices/${id}`) })

const NAMES: Record<Line['kind'], string> = {
  rent: 'Tiền phòng',
  electricity: 'Điện',
  water: 'Nước',
  trash: 'Rác',
  internet: 'Wifi',
  other: 'Khác',
  rounding: 'Làm tròn',
  credit: 'Trừ tiền đóng dư',
}

export const lineName = ({ kind, label }: Line) => label ?? NAMES[kind]

/** How the amount came about, such as 1.240 → 1.326, 86 kWh × 3.500đ. */
export function lineDetail({ kind, from, to, quantity, outOf, unitPrice }: Line): string | null {
  if (quantity === null || unitPrice === null) return null
  if (kind === 'rent') return `${quantity}/${outOf} ngày × ${spacedNumber(unitPrice)}đ`
  const unit = kind === 'electricity' ? 'kWh' : 'khối'
  const numbers =
    from === null || to === null ? 'Thay đồng hồ' : `${spacedNumber(from)} → ${spacedNumber(to)}`
  return `${numbers}, ${spacedNumber(quantity)} ${unit} × ${spacedNumber(unitPrice)}đ`
}
