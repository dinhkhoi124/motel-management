import { randomUUID } from 'node:crypto'
import type { NestExpressApplication } from '@nestjs/platform-express'
import type { DataSource } from 'typeorm'
import { daysIn, lastDay, today } from '../src/dates'
import { type Agent, invoice, letRoom, m1, m2, makeBill, moveOut, row, setPrices } from './billing-support'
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

const DEPOSIT = 2_500_000
const path = (leaseId: string) => `/api/move-outs/${leaseId}`
const preview = (leaseId: string, values: object) => agent.post(`${path(leaseId)}/preview`).send(values)
const undo = (leaseId: string) => agent.post(`${path(leaseId)}/undo`)
const cash = (id: string, amount: number) =>
  agent.post(`/api/invoices/${id}/cash`).send({ paymentId: randomUUID(), amount })
const end = (endedOn: string, electricity: number, water: number, change = {}) => ({
  ...{ endedOn, electricity, water },
  ...change,
})
const ofRoom = async (roomId: string) => (await agent.get(`/api/move-outs/room/${roomId}`)).body.moveOut
const isRunning = async (leaseId: string) =>
  (await agent.get('/api/leases')).body.some(({ id }: { id: string }) => id === leaseId)

/** Rent for ten days, 30 kWh, 2 m³, trash and internet, rounded to 1,000. */
const TEN_DAYS =
  Math.round((Math.round((2_500_000 * 10) / daysIn(m1)) + 30 * 3500 + 2 * 15_000 + 80_000) / 1000) * 1000

test('the deposit pays the last bill, and the rest goes back', async () => {
  const { leaseId, roomId } = await letRoom(agent, m1, { deposit: DEPOSIT })
  const values = end(`${m1}-10`, 1030, 52)
  const before = (await preview(leaseId, values).expect(200)).body
  expect(before).toMatchObject({ deposit: DEPOSIT, credit: 0, debts: [], balance: DEPOSIT - TEN_DAYS })
  expect(before.bills).toMatchObject([{ month: m1, total: TEN_DAYS }])
  // Looking changes nothing.
  expect(await isRunning(leaseId)).toBe(true)
  expect((await row(agent, m1, leaseId)).invoice).toBeNull()

  await moveOut(agent, leaseId, values)
  expect(await isRunning(leaseId)).toBe(false)
  const { id } = (await row(agent, m1, leaseId)).invoice
  const bill = await invoice(agent, id)
  expect(bill).toMatchObject({
    total: TEN_DAYS,
    left: 0,
    payments: [{ method: 'deposit', amount: TEN_DAYS }],
  })
  expect(await ofRoom(roomId)).toMatchObject({ leaseId, endedOn: `${m1}-10`, balance: DEPOSIT - TEN_DAYS })
  const single = agent.post(`/api/invoices/${id}/payments/${bill.payments[0].id}/undo`)
  expect((await single.expect(409)).body.code).toBe('deposit_payment')
})

test('older debts come first, and what is missing stays to be collected', async () => {
  const { leaseId } = await letRoom(agent, m2, { deposit: DEPOSIT })
  const old = await makeBill(agent, m2, leaseId)
  const result = await moveOut(agent, leaseId, end(`${m1}-10`, 1116, 59, { damage: 300_000 }))
  const last = TEN_DAYS + 300_000
  expect(result).toMatchObject({
    debts: [{ month: m2, left: 2_986_000 }],
    bills: [{ total: last }],
    balance: DEPOSIT - 2_986_000 - last,
  })
  expect(result.bills[0].lines).toContainEqual(expect.objectContaining({ kind: 'other', amount: 300_000 }))
  expect((await invoice(agent, old)).left).toBe(486_000)
})

test('a bill that was made for the whole month is replaced, unless it is right or paid', async () => {
  const first = await letRoom(agent, m1, { deposit: DEPOSIT })
  const old = await makeBill(agent, m1, first.leaseId)
  await moveOut(agent, first.leaseId, end(`${m1}-10`, 1030, 52))
  expect((await invoice(agent, old)).voidedAt).not.toBeNull()

  const second = await letRoom(agent, m1, { deposit: DEPOSIT })
  const right = await makeBill(agent, m1, second.leaseId)
  await cash(right, 2_986_000).expect(204)
  const early = await preview(second.leaseId, end(`${m1}-10`, 1030, 52)).expect(409)
  expect(early.body.code).toBe('invoice_paid')
  const result = await moveOut(agent, second.leaseId, end(lastDay(m1), 1086, 57))
  expect(result).toMatchObject({ bills: [], debts: [], balance: DEPOSIT })
  await undo(second.leaseId).expect(204)
  expect(await invoice(agent, right)).toMatchObject({ voidedAt: null, left: 0 })
})

test('months without a bill get one each, and the meters are billed once', async () => {
  const { leaseId } = await letRoom(agent, m2, { deposit: DEPOSIT })
  const { bills } = await moveOut(agent, leaseId, end(`${m1}-03`, 1050, 55))
  const electricity = bills.map(
    ({ lines }: { lines: { kind: string; quantity: number }[] }) =>
      lines.find(({ kind }) => kind === 'electricity')?.quantity ?? 0,
  )
  expect(bills.map(({ month }: { month: string }) => month)).toEqual([m2, m1])
  expect(electricity).toEqual([50, 0])
})

test('a replaced meter may show less than before', async () => {
  const { leaseId } = await letRoom(agent, m1, { deposit: DEPOSIT })
  const wrong = await preview(leaseId, end(`${m1}-10`, 12, 52)).expect(400)
  expect(wrong.body.fields).toEqual({ electricity: 'below_last' })
  const result = await moveOut(agent, leaseId, end(`${m1}-10`, 12, 52, { electricityUsed: 30 }))
  expect(result.bills).toMatchObject([{ total: TEN_DAYS }])
})

test('what was paid too much goes back as well', async () => {
  const { leaseId } = await letRoom(agent, m2, { deposit: DEPOSIT })
  const id = await makeBill(agent, m2, leaseId)
  await db.query(
    `INSERT INTO payments (property_id, invoice_id, amount, method, paid_on)
     SELECT property_id, id, 5986000, 'transfer', $2 FROM invoices WHERE id = $1`,
    [id, today()],
  )
  const result = await moveOut(agent, leaseId, end(`${m1}-10`, 1116, 59))
  expect(result.bills).toMatchObject([{ total: 0 }])
  expect(result).toMatchObject({ credit: 3_000_000 - TEN_DAYS, balance: DEPOSIT + 3_000_000 - TEN_DAYS })
})

test('a move-out is undone completely, until somebody else moves in', async () => {
  const { leaseId, roomId } = await letRoom(agent, m1, { deposit: DEPOSIT })
  await moveOut(agent, leaseId, end(`${m1}-10`, 1030, 52))
  await undo(leaseId).expect(204)
  await undo(leaseId).expect(404)
  expect(await isRunning(leaseId)).toBe(true)
  expect(await ofRoom(roomId)).toBeNull()
  const view = await row(agent, m1, leaseId)
  expect(view).toMatchObject({ leftOn: null, invoice: null, from: { electricity: 1000, water: 50 } })
  const [{ sum }] = await db.query(
    `SELECT COALESCE(SUM(amount), 0)::int AS sum FROM payments
     JOIN invoices ON invoices.id = invoice_id WHERE lease_id = $1`,
    [leaseId],
  )
  expect(sum).toBe(0)

  await moveOut(agent, leaseId, end(`${m1}-10`, 1030, 52))
  const next = { roomId, name: 'Trần Thị Mẫu', phone: '0900000222', address: 'chị', occupants: 1 }
  const dates = { startedOn: `${m1}-20`, readOn: `${m1}-20`, endsOn: '2059-01-01' }
  const lease = { ...next, ...dates, rent: 1, deposit: 0, electricity: 1030, water: 52 }
  await agent.post('/api/leases').send(lease).expect(201)
  expect((await undo(leaseId).expect(409)).body.code).toBe('room_occupied')
})

test('two phones at once, and a payment after the preview', async () => {
  const { leaseId } = await letRoom(agent, m2, { deposit: DEPOSIT })
  const id = await makeBill(agent, m2, leaseId)
  const values = end(`${m1}-10`, 1116, 59)
  const { balance } = (await preview(leaseId, values).expect(200)).body
  await cash(id, 1_000_000).expect(204)
  const late = await agent
    .post(path(leaseId))
    .send({ ...values, balance })
    .expect(409)
  expect(late.body.code).toBe('settlement_changed')
  expect(await isRunning(leaseId)).toBe(true)
  const confirmed = { ...values, balance: balance + 1_000_000 }
  const answers = await Promise.all([1, 2].map(() => agent.post(path(leaseId)).send(confirmed)))
  expect(answers.map(({ status }) => status).sort()).toEqual([204, 404])
})

test('another property cannot look at it or do it', async () => {
  const { leaseId, roomId } = await letRoom(agent, m1, { deposit: DEPOSIT })
  const stranger = await signedIn(app, '0900000002')
  const values = end(`${m1}-10`, 1030, 52)
  await stranger
    .post(`${path(leaseId)}/preview`)
    .send(values)
    .expect(404)
  await stranger
    .post(path(leaseId))
    .send({ ...values, balance: 0 })
    .expect(404)
  await moveOut(agent, leaseId, values)
  await stranger.post(`${path(leaseId)}/undo`).expect(404)
  expect((await stranger.get(`/api/move-outs/room/${roomId}`)).body.moveOut).toBeNull()
  expect(await row(agent, m1, leaseId)).toMatchObject({ leftOn: `${m1}-10` })
})
