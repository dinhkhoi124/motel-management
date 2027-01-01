import { daysBetween, today } from '../format'
import { Tag } from '../ui/Tag'
import type { InvoiceSummary } from './invoices'

/** How far the payment of a bill is. What needs action first wins. */
export function InvoiceTag({ invoice: { left, paid, dueOn, sentAt } }: { invoice: InvoiceSummary }) {
  if (left === 0) return <Tag look="paid">Đã đóng</Tag>
  const late = daysBetween(dueOn, today())
  if (late > 0) return <Tag look="overdue">Trễ {late} ngày</Tag>
  if (paid > 0) return <Tag look="partial">Đóng một phần</Tag>
  return <Tag look="unpaid">{sentAt ? 'Chưa đóng' : 'Chưa gửi'}</Tag>
}
