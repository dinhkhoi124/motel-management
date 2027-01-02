import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { billingMonth, type Row } from '../billing/billing'
import type { Lease, RoomSummary } from '../rooms/rooms'
import { tasksOf } from './tasks'

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2027-02-03T05:00:00Z') })
})
afterEach(() => vi.useRealTimers())

const rooms: RoomSummary[] = ['101', '102'].map((code) => ({ id: code, code, rent: 1 }))
const leases = [{ roomId: '101', endsOn: '2027-02-20' }] as Lease[]
const row = (change: object) =>
  ({ room: '101', invoice: null, bill: null, used: { electricity: null, water: null }, ...change }) as Row
const titles = (rows: Row[], hasPrices = true) =>
  tasksOf({
    rooms,
    leases,
    unpaid: [],
    unclear: 0,
    refunds: [],
    billing: { '2027-02': { hasPrices, rows } },
  }).map(({ title }) => title)
const LATER = ['Phòng 101 sắp hết hợp đồng', '1 phòng đang trống']

test('the month to finish changes on the 25th', () => {
  expect(billingMonth('2027-02-24')).toBe('2027-02')
  expect(billingMonth('2027-02-25')).toBe('2027-03')
  expect(billingMonth('2026-12-31')).toBe('2027-01')
})

test('first the meters, then the bills, then nothing', () => {
  const bill = { lines: [], total: 1000 }
  expect(titles([row({})])).toEqual(['Chốt số tháng 1/2027', ...LATER])
  expect(titles([row({}), row({ bill })])).toEqual(['Chốt số tháng 1/2027', ...LATER])
  expect(titles([row({ bill })])).toEqual(['Tạo hóa đơn tháng 2/2027', ...LATER])
  expect(titles([row({ invoice: { id: 'x', total: 1 } })])).toEqual(LATER)
  expect(titles([row({})], false)[0]).toBe('Nhập giá điện, nước, phí')
})

test('a new tenant gets a bill without any numbers', () => {
  const isNew = { isNew: true, used: { electricity: 0, water: 0 } }
  expect(titles([row({ ...isNew, bill: { lines: [], total: 1 } })])[0]).toBe('Tạo hóa đơn tháng 2/2027')
})

test('bills to send, transfers without a room and late payments', () => {
  const invoice = (change: object) =>
    ({ id: 'x', room: '101', left: 1_000_000, sentAt: '2027-02-01', dueOn: '2027-02-05', ...change }) as never
  const unpaid = [
    invoice({ sentAt: null }),
    invoice({ dueOn: '2027-02-02' }),
    invoice({ dueOn: '2027-01-05' }),
    invoice({}),
  ]
  const tasks = tasksOf({
    rooms,
    leases,
    unpaid,
    unclear: 2,
    refunds: [{ leaseId: 'x', room: '102', name: 'Thử', phone: '0900000111', amount: 50_000 }],
    billing: { '2027-01': { hasPrices: true, rows: [] } },
  }).slice(0, 4)
  expect(tasks.map(({ title }) => title)).toEqual([
    'Gửi 1 hóa đơn',
    '2 khoản tiền chưa rõ phòng',
    '2 hóa đơn trễ hạn',
    'Trả lại tiền cho 1 người đã dọn đi',
  ])
  expect(tasks[2]?.detail).toBe('Phòng 101, 2.000.000đ')
})
