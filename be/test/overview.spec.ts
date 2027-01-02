import { randomUUID } from 'node:crypto'
import type { NestExpressApplication } from '@nestjs/platform-express'
import type { DataSource } from 'typeorm'
import { addMonths, today } from '../src/dates'
import { parsePeriod, periodBars, periodBefore } from '../src/modules/overview/period'
import { type Agent, invoice, letRoom, m1, m2, m3, makeBill, moveOut, setPrices } from './billing-support'
import { signedIn, startApp } from './support'

let app: NestExpressApplication
let db: DataSource
let stop: () => Promise<void>
let agent: Agent

beforeAll(async () => {
  ;({ app, db, stop } = await startApp())
  agent = await signedIn(app, '0900000001')
  await setPrices(agent, db)
})
afterAll(() => stop?.())

const view = async (period = '') => (await agent.get(`/api/overview/${period}`).expect(200)).body
const expense = (change = {}) => ({
  ...{ id: randomUUID(), month: m1, spentOn: today(), category: 'repair', amount: 200_000, note: 'Thay vòi' },
  ...change,
})
const spend = (body: object) => agent.post('/api/expenses').send(body)
const cash = (id: string, amount: number) =>
  agent.post(`/api/invoices/${id}/cash`).send({ paymentId: randomUUID(), amount }).expect(204)

test('periods and what surrounds them', () => {
  const keys = (text: string) => periodBars(parsePeriod(text) ?? fail()).map(({ key }) => key)
  const before = (text: string) => periodBefore(parsePeriod(text) ?? fail())?.key
  expect(keys('2027-02')).toEqual(['2026-09', '2026-10', '2026-11', '2026-12', '2027-01', '2027-02'])
  expect(keys('2026-Q4')).toEqual(['2026-Q1', '2026-Q2', '2026-Q3', '2026-Q4'])
  expect(keys('2026')).toHaveLength(12)
  expect(keys('2026-12-20_2027-02-03')).toEqual([
    '2026-12-20_2026-12-31',
    '2027-01-01_2027-01-31',
    '2027-02-01_2027-02-03',
  ])
  expect([before('2027-01'), before('2027-Q1'), before('2027')]).toEqual(['2026-12', '2026-Q4', undefined])
  for (const wrong of ['', 'x', '2026-13', '2026-Q5', '2026-02-30_2026-03-01', '2026-03-02_2026-03-01'])
    expect(parsePeriod(wrong)).toBeNull()
  expect(parsePeriod('2020-01-01_2026-01-01')).toBeNull()
})

test('expenses are added once, crossed out, and stay in their own house', async () => {
  const body = expense({ amount: 1_234 })
  await Promise.all([1, 2].map(() => spend(body).expect(204)))
  const list = async () => (await agent.get(`/api/expenses/month/${m1}`).expect(200)).body
  expect(await list()).toMatchObject([{ id: body.id, amount: 1_234, category: 'repair', kwh: null }])
  const stranger = await signedIn(app, '0900000002')
  expect((await stranger.get(`/api/expenses/month/${m1}`)).body).toEqual([])
  await stranger.post(`/api/expenses/${body.id}/void`).expect(404)
  await agent.post(`/api/expenses/${body.id}/void`).expect(204)
  await agent.post(`/api/expenses/${body.id}/void`).expect(404)
  expect(await list()).toEqual([])
  const late = await spend(expense({ spentOn: '2059-01-01', amount: 0 })).expect(400)
  expect(late.body.fields).toEqual({ amount: 'required' })
  expect((await spend(expense({ spentOn: '2059-01-01' })).expect(400)).body.fields).toEqual({
    spentOn: 'in_future',
  })
})

test('every figure equals a calculation that shares no code with it', async () => {
  // Three months with full, partly paid, unpaid and replaced bills, a move-out, and a payment taken back.
  const rooms = [await letRoom(agent, m3), await letRoom(agent, m2), await letRoom(agent, m2)]
  const bills: string[] = []
  for (const [index, month] of [m3, m2, m1].entries())
    bills.push(await makeBill(agent, month, rooms[0]?.leaseId ?? '', 1086 + index * 50, 57 + index * 4))
  bills.push(await makeBill(agent, m2, rooms[1]?.leaseId ?? '', 1123, 61))
  bills.push(await makeBill(agent, m2, rooms[2]?.leaseId ?? '', 1040, 52))
  await cash(bills[0] ?? '', 2_986_000)
  await cash(bills[1] ?? '', 1_000_000)
  await cash(bills[3] ?? '', 500_000)
  const { payments } = await invoice(agent, bills[3] ?? '')
  await agent.post(`/api/invoices/${bills[3]}/payments/${payments[0].id}/undo`).expect(204)
  const change = { label: 'Giảm', amount: -100_000 }
  await agent.post(`/api/invoices/${bills[4]}/adjust`).send(change).expect(201)
  const leaving = await letRoom(agent, m1, { deposit: 2_500_000 })
  await moveOut(agent, leaving.leaseId, { endedOn: `${m2}-10`, electricity: 1030, water: 52 })
  await spend(expense()).expect(204)
  await spend(expense({ month: m3, category: 'electricity', amount: 700_000, kwh: 250 })).expect(204)

  const [property] = await db.query('SELECT property_id FROM rooms WHERE code = $1', [rooms[0]?.code])
  const sumOf = async (sql: string, ...values: string[]): Promise<number> =>
    Number((await db.query(sql, [property.property_id, ...values]))[0].sum)
  for (const month of [m3, m2, m1]) {
    const day = `${month}-01`
    const due = await sumOf(
      `SELECT COALESCE(SUM(amount), 0) AS sum FROM invoice_lines WHERE invoice_id IN (
         SELECT id FROM invoices WHERE property_id = $1 AND month = $2 AND voided_at IS NULL)`,
      day,
    )
    // What went back to a tenant who left counts with their last bill.
    const returned = await sumOf(
      `SELECT COALESCE(SUM(credit), 0) AS sum FROM move_outs JOIN leases ON leases.id = lease_id
        WHERE move_outs.property_id = $1 AND to_char(ended_on, 'YYYY-MM') = $2`,
      addMonths(month, -1),
    )
    const paid = await sumOf(
      `SELECT COALESCE(SUM(amount), 0) AS sum FROM payments
        WHERE invoice_id IN (SELECT id FROM invoices WHERE property_id = $1 AND month = $2)`,
      day,
    )
    const received = paid - returned
    const spent = await sumOf(
      'SELECT COALESCE(SUM(amount), 0) AS sum FROM expenses WHERE property_id = $1 AND month = $2 AND voided_at IS NULL',
      day,
    )
    expect(await view(month)).toMatchObject({ due, received, spent, left: due - received })
  }
  const all = await view(m2)
  expect(all.statuses).toEqual([
    { status: 'paid', count: 0, left: 0 },
    expect.objectContaining({ status: 'partial' }),
    expect.objectContaining({ status: 'waiting' }),
    expect.objectContaining({ status: 'late' }),
  ])
  expect(all.statuses.reduce((sum: number, { count }: { count: number }) => sum + count, 0)).toBe(3)
  expect(all.most.electricity).toMatchObject({ room: rooms[1]?.code, used: 123 })
  expect(all.previous.due).toBe((await view(m3)).due)
  // Two rooms stayed. The third tenant left on the 10th.
  expect((await view(m1)).occupied).toBe(3)
  expect((await view(m3)).occupied).toBe(4)
})

test('a year equals its months and its quarters, and days count what moved on them', async () => {
  const years = [...new Set([m3, m2, m1].map((month) => month.slice(0, 4)))]
  for (const year of years) {
    const whole = await view(year)
    const total = (items: { received: number; spent: number }[], key: 'received' | 'spent') =>
      items.reduce((sum, item) => sum + item[key], 0)
    const quarters = (await view(`${year}-Q1`)).bars
    for (const key of ['received', 'spent'] as const) {
      expect(total(whole.bars, key)).toBe(whole[key])
      expect(total(quarters, key)).toBe(whole[key])
    }
  }
  const received = (await Promise.all([m3, m2, m1].map(view))).reduce((sum, one) => sum + one.received, 0)
  const now = today()
  expect(await view(`${now}_${now}`)).toMatchObject({ received, kind: 'days', previous: null })
  // The bills of this month were not sent, and nobody has paid one.
  expect((await view()).period).toBe(m2)
  await agent.get(`/api/overview/${addMonths(now.slice(0, 7), 1)}`).expect(404)
  await agent.get('/api/overview/2026-99').expect(404)
})

test('the price of electricity next to that of the company', async () => {
  const { electricity } = (await agent.get('/api/expenses/electricity').expect(200)).body
  const { electricity: kwh } = await view(m2)
  expect(electricity).toEqual({
    ...{ month: m3, amount: 700_000, kwh: 250, average: 2800, price: 3500 },
    sold: { kwh, amount: kwh * 3500 },
  })
})

function fail(): never {
  throw new Error('No period')
}
