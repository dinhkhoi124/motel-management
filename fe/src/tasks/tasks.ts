import { billingMonth, type MonthData, type Row, toRead, usedMonth } from '../billing/billing'
import type { InvoiceSummary } from '../billing/invoices'
import { addMonths, dateText, dong, monthText, today } from '../format'
import type { Refund } from '../money/refunds'
import { endsSoon, type Lease, type RoomSummary } from '../rooms/rooms'

export interface Task {
  title: string
  detail: string
  button: string
  to: string
  /** From 0 to 1, for work that takes several steps. */
  progress?: number
}

export const taskMonths = () => {
  const month = billingMonth()
  return [addMonths(month, -1), month]
}

/** What is left to do, the most urgent first. */
export function tasksOf(data: {
  rooms: RoomSummary[]
  leases: Lease[]
  unpaid: InvoiceSummary[]
  /** How many transfers wait for a room. */
  unclear: number
  /** Money that belongs to tenants who have left. */
  refunds: Refund[]
  /** By month. */
  billing: Record<string, MonthData>
}): Task[] {
  const { rooms, leases, unpaid, unclear, refunds, billing } = data
  if (rooms.length === 0)
    return [{ title: 'Thêm phòng', detail: 'Chưa có phòng nào', button: 'Bắt đầu', to: '/phong' }]
  const tasks: Task[] = []
  const months = Object.keys(billing).sort()
  if (leases.length > 0 && months.every((month) => !billing[month]?.hasPrices))
    tasks.push({
      title: 'Nhập giá điện, nước, phí',
      detail: 'Cần có giá để tính tiền',
      button: 'Nhập giá',
      to: '/cai-dat/gia',
    })
  for (const month of months) tasks.push(...billingTasks(month, billing[month]?.rows ?? []))
  tasks.push(...moneyTasks(unpaid, unclear))
  if (refunds.length > 0)
    tasks.push({
      title: `Trả lại tiền cho ${refunds.length} người đã dọn đi`,
      detail: refunds.map(({ room, amount }) => `Phòng ${room}, ${dong(amount)}`).join('. '),
      button: 'Xem',
      to: '/thu-tien',
    })
  const byRoom = new Map(leases.map((lease) => [lease.roomId, lease]))
  const ending = leases.filter(endsSoon).sort((a, b) => (a.endsOn < b.endsOn ? -1 : 1))
  for (const { roomId, endsOn } of ending)
    tasks.push({
      title: `Phòng ${rooms.find(({ id }) => id === roomId)?.code} ${endsOn < today() ? 'đã' : 'sắp'} hết hợp đồng`,
      detail: dateText(endsOn),
      button: 'Xem phòng',
      to: `/phong/${roomId}`,
    })
  const empty = rooms.filter(({ id }) => !byRoom.has(id))
  if (empty.length > 0)
    tasks.push({
      title: `${empty.length} phòng đang trống`,
      detail: empty.map(({ code }) => code).join(', '),
      button: 'Xem phòng',
      to: empty.length === 1 ? `/phong/${empty[0]?.id}` : '/phong',
    })
  return tasks
}

function moneyTasks(unpaid: InvoiceSummary[], unclear: number): Task[] {
  const tasks: Task[] = []
  const unsent = unpaid.filter(({ sentAt }) => !sentAt)
  const late = unpaid.filter(({ sentAt, dueOn }) => sentAt && dueOn < today())
  const roomsOf = (invoices: InvoiceSummary[]) => [...new Set(invoices.map(({ room }) => room))].join(', ')
  if (unsent.length > 0)
    tasks.push({
      title: `Gửi ${unsent.length} hóa đơn`,
      detail: `Phòng ${roomsOf(unsent)}`,
      button: 'Gửi qua Zalo',
      to: '/gui-hoa-don',
    })
  if (unclear > 0)
    tasks.push({
      title: `${unclear} khoản tiền chưa rõ phòng`,
      detail: 'Chọn phòng để ghi đã đóng',
      button: 'Xem',
      to: '/thu-tien?xem=unclear',
    })
  if (late.length > 0)
    tasks.push({
      title: `${late.length} hóa đơn trễ hạn`,
      detail: `Phòng ${roomsOf(late)}, ${dong(late.reduce((sum, { left }) => sum + left, 0))}`,
      button: 'Xem thu tiền',
      to: '/thu-tien',
    })
  return tasks
}

function billingTasks(month: string, rows: Row[]): Task[] {
  const tasks: Task[] = []
  const name = monthText(month).toLowerCase()
  const all = toRead(rows)
  const missing = all.filter(({ bill, used }) => !bill && (used.electricity === null || used.water === null))
  // A new tenant pays when they arrive, whatever is left to read in the other rooms.
  const ready = rows.filter(({ bill, isNew }) => bill && (isNew || missing.length === 0))
  if (missing.length > 0)
    tasks.push({
      title: `Chốt số ${monthText(usedMonth(month)).toLowerCase()}`,
      detail: `Còn ${missing.length} phòng`,
      button: missing.length < all.length ? 'Nhập tiếp' : 'Bắt đầu',
      to: `/chot-so/${month}`,
      progress: 1 - missing.length / all.length,
    })
  if (ready.length > 0)
    tasks.push({
      title: `Tạo hóa đơn ${name}`,
      detail: `${ready.length} phòng, ${dong(ready.reduce((sum, { bill }) => sum + (bill?.total ?? 0), 0))}`,
      button: 'Kiểm tra',
      to: `/chot-so/${month}/kiem-tra`,
    })
  return tasks
}
