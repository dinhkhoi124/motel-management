import { queryOptions } from '@tanstack/react-query'
import { api } from '../api'
import { spacedNumber } from '../format'
import type { Line } from './billing'

export interface InvoiceSummary {
  id: string
  room: string
  name: string
  month: string
  total: number
}

export interface Invoice extends InvoiceSummary {
  dueOn: string
  createdAt: string
  voidedAt: string | null
  /** The bill that took its place. */
  replacedBy: string | null
  lines: Line[]
}

export const invoicesQuery = (month: string) =>
  queryOptions({
    queryKey: ['invoices', 'month', month],
    queryFn: () => api<InvoiceSummary[]>('GET', `/invoices/month/${month}`),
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
