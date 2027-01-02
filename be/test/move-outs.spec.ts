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

// Everybody leaves on the 10th of last month, whose rent is paid already. The last bill is the one of this month.
const LEFT = `${m2}-10`
/** The rent for the days after the 10th. */
const REFUND = 2_500_000 - Math.round((2_500_000 * 10) / daysIn(m2))
/** 30 kWh, 2 m³, trash and internet, less the refund, rounded to 1,000. */
const USED = 30 * 3500 + 2 * 15_000 + 80_000
const LAST = Math.round((USED - REFUND) / 1000) * 1000
const sumOfPayments = async (leaseId: string) =>
  (
    await db.query(
      `SELECT COALESCE(SUM(amount), 0)::int AS sum FROM payments
       JOIN invoices ON invoices.id = invoice_id WHERE lease_id = $1`,
      [leaseId],
    )
  )[0].sum

test('the deposit and the rent for the other days go back, less what was used', async () => {
  const { leaseId, roomId } = await letRoom(agent, m2, { deposit: DEPOSIT })
  await cash(await makeBill(agent, m2, leaseId), 2_986_000).expect(204)
  const values = end(LEFT, 1116, 59)
  const before = (await preview(leaseId, values).expect(200)).body
  expect(before).toMatchObject({ deposit: DEPOSIT, credit: -LAST, debts: [], balance: DEPOSIT - LAST })
  expect(before.bills).toMatchObject([{ month: m1, total: LAST }])
  expect(before.bills[0].lines).toContainEqual(expect.objectContaining({ kind: 'refund', amount: -REFUND }))
  // Looking changes nothing.
  expect(await isRunning(leaseId)).toBe(true)
  expect((await row(agent, m1, leaseId)).invoice).toBeNull()

  await moveOut(agent, leaseId, values)
  expect(await isRunning(leaseId)).toBe(false)
  const { id } = (await row(agent, m1, leaseId)).invoice
  expect(await invoice(agent, id)).toMatchObject({ total: LAST, left: 0, payments: [] })
  expect(await ofRoom(roomId)).toMatchObject({ leaseId, endedOn: LEFT, balance: DEPOSIT - LAST })
})

test('rent that was paid on paper goes back as well, and damage is taken off', async () => {
  const { leaseId } = await letRoom(agent, m1, { deposit: DEPOSIT })
  const { balance, bills } = await moveOut(agent, leaseId, end(LEFT, 1030, 52, { damage: 300_000 }))
  expect(balance).toBe(DEPOSIT - LAST - 300_000)
  expect(bills[0].lines).toContainEqual(expect.objectContaining({ kind: 'other', amount: 300_000 }))
})

test('the deposit pays the last bill of somebody who stayed until the end of the month', async () => {
  const { leaseId } = await letRoom(agent, m1, { deposit: DEPOSIT })
  const { balance } = await moveOut(agent, leaseId, end(lastDay(m2), 1030, 52))
  expect(balance).toBe(DEPOSIT - USED)
  const bill = await invoice(agent, (await row(agent, m1, leaseId)).invoice.id)
  expect(bill).toMatchObject({ total: USED, left: 0, payments: [{ method: 'deposit', amount: USED }] })
  const single = agent.post(`/api/invoices/${bill.id}/payments/${bill.payments[0].id}/undo`)
  expect((await single.expect(409)).body.code).toBe('deposit_payment')
})

test('rent that goes back pays debts first, and what is missing stays to be collected', async () => {
  const { leaseId, roomId } = await letRoom(agent, m2, { deposit: 1_000_000 })
  const old = await makeBill(agent, m2, leaseId)
  const result = await moveOut(agent, leaseId, end(LEFT, 1116, 59))
  const missing = 2_986_000 - 1_000_000 + LAST
  expect(result).toMatchObject({ debts: [{ month: m2, left: 2_986_000 }], credit: -LAST, balance: -missing })
  const { left, payments } = await invoice(agent, old)
  expect(left).toBe(missing)
  expect(payments.map(({ method, amount }: { method: string; amount: number }) => [method, amount])).toEqual(
    expect.arrayContaining([
      ['offset', -LAST],
      ['deposit', 1_000_000],
    ]),
  )
  const last = await invoice(agent, (await row(agent, m1, leaseId)).invoice.id)
  expect(last).toMatchObject({ total: LAST, paid: LAST, left: 0 })
  // Only the deposit is new money, and nothing was returned.
  expect(await sumOfPayments(leaseId)).toBe(1_000_000)
  const [{ credit }] = await db.query('SELECT credit FROM move_outs WHERE lease_id = $1', [leaseId])
  expect(credit).toBe(0)
  const single = agent.post(`/api/invoices/${old}/payments/${payments[0].id}/undo`)
  expect((await single.expect(409)).body.code).toBe('deposit_payment')
  await undo(leaseId).expect(204)
  expect(await sumOfPayments(leaseId)).toBe(0)
  expect(await ofRoom(roomId)).toBeNull()
})

test('a bill for a month in which nobody lives there is replaced, unless it is paid', async () => {
  const first = await letRoom(agent, m1, { deposit: DEPOSIT })
  const old = await makeBill(agent, m1, first.leaseId)
  await moveOut(agent, first.leaseId, end(LEFT, 1030, 52))
  expect((await invoice(agent, old)).voidedAt).not.toBeNull()

  const second = await letRoom(agent, m1, { deposit: DEPOSIT })
  await cash(await makeBill(agent, m1, second.leaseId), 2_986_000).expect(204)
  const early = await preview(second.leaseId, end(LEFT, 1030, 52)).expect(409)
  expect(early.body.code).toBe('invoice_paid')
})

test('months without a bill get one each, and the meters are billed once', async () => {
  const { leaseId } = await letRoom(agent, m2, { deposit: DEPOSIT })
  const { bills } = await moveOut(agent, leaseId, end(`${m2}-03`, 1050, 55))
  const electricity = bills.map(
    ({ lines }: { lines: { kind: string; quantity: number }[] }) =>
      lines.find(({ kind }) => kind === 'electricity')?.quantity ?? 0,
  )
  expect(bills.map(({ month }: { month: string }) => month)).toEqual([m2, m1])
  expect(electricity).toEqual([50, 0])
  // The first one knows already that the tenant left, so nothing goes back.
  expect(bills[0].lines[0]).toMatchObject({ kind: 'rent', quantity: 3 })
  expect(bills[1].lines.map(({ kind }: { kind: string }) => kind)).toEqual(['trash', 'internet'])
})

test('somebody who came and left in one month, also without any bill before', async () => {
  const start = `${m2}-04`
  const change = { startedOn: start, readOn: start, deposit: DEPOSIT }
  const { leaseId } = await letRoom(agent, m2, change)
  const { bills } = await moveOut(agent, leaseId, end(LEFT, 1030, 52))
  expect(bills).toMatchObject([{ month: m2 }, { month: m1, total: USED }])
  expect(bills[0].lines[0]).toMatchObject({ kind: 'rent', quantity: 7 })
  await undo(leaseId).expect(204)
  // The bill with the rent for seven days is gone too.
  expect(await row(agent, m2, leaseId)).toMatchObject({ isNew: true, invoice: null })
})

test('a replaced meter may show less than before', async () => {
  const { leaseId } = await letRoom(agent, m1, { deposit: DEPOSIT })
  const wrong = await preview(leaseId, end(LEFT, 12, 52)).expect(400)
  expect(wrong.body.fields).toEqual({ electricity: 'below_last' })
  const result = await moveOut(agent, leaseId, end(LEFT, 12, 52, { electricityUsed: 30 }))
  expect(result.bills).toMatchObject([{ total: LAST }])
})

test('what was paid too much goes back as well', async () => {
  const { leaseId } = await letRoom(agent, m2, { deposit: DEPOSIT })
  const id = await makeBill(agent, m2, leaseId)
  await db.query(
    `INSERT INTO payments (property_id, invoice_id, amount, method, paid_on)
     SELECT property_id, id, 5986000, 'transfer', $2 FROM invoices WHERE id = $1`,
    [id, today()],
  )
  const result = await moveOut(agent, leaseId, end(LEFT, 1116, 59))
  expect(result).toMatchObject({ credit: 3_000_000 - LAST, balance: DEPOSIT + 3_000_000 - LAST })
})

test('a move-out is undone completely, until somebody else moves in', async () => {
  const { leaseId, roomId } = await letRoom(agent, m1, { deposit: DEPOSIT })
  await moveOut(agent, leaseId, end(LEFT, 1030, 52))
  await undo(leaseId).expect(204)
  await undo(leaseId).expect(404)
  expect(await isRunning(leaseId)).toBe(true)
  expect(await ofRoom(roomId)).toBeNull()
  const view = await row(agent, m1, leaseId)
  expect(view).toMatchObject({ leftOn: null, invoice: null, from: { electricity: 1000, water: 50 } })
  expect(await sumOfPayments(leaseId)).toBe(0)

  await moveOut(agent, leaseId, end(LEFT, 1030, 52))
  const next = { roomId, name: 'Trần Thị Mẫu', phone: '0900000222', address: 'chị', occupants: 1 }
  const dates = { startedOn: `${m2}-20`, readOn: `${m2}-20`, endsOn: '2059-01-01' }
  const lease = { ...next, ...dates, rent: 1, deposit: 0, electricity: 1030, water: 52 }
  await agent.post('/api/leases').send(lease).expect(201)
  expect((await undo(leaseId).expect(409)).body.code).toBe('room_occupied')
})

test('two phones at once, and a payment after the preview', async () => {
  const { leaseId } = await letRoom(agent, m2, { deposit: DEPOSIT })
  const id = await makeBill(agent, m2, leaseId)
  const values = end(LEFT, 1116, 59)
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
  const values = end(LEFT, 1030, 52)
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
  expect(await row(agent, m1, leaseId)).toMatchObject({ leftOn: LEFT })
})

test('money that arrives after the tenant left is shown until it went back', async () => {
  const { leaseId } = await letRoom(agent, m1, { deposit: DEPOSIT })
  await moveOut(agent, leaseId, end(LEFT, 1030, 52))
  const open = async () =>
    (await agent.get('/api/move-outs/refunds').expect(200)).body.filter(
      (one: { leaseId: string }) => one.leaseId === leaseId,
    )
  // The rent for the other days was returned with the deposit.
  expect(await open()).toEqual([])
  const { id } = (await row(agent, m1, leaseId)).invoice
  await db.query(
    `INSERT INTO payments (property_id, invoice_id, amount, method, paid_on)
     SELECT property_id, id, 700000, 'transfer', $2 FROM invoices WHERE id = $1`,
    [id, today()],
  )
  expect(await open()).toMatchObject([{ amount: 700_000, name: expect.any(String) }])
  const refund = (amount: number) => agent.post(`${path(leaseId)}/refund`).send({ amount })
  expect((await refund(1).expect(409)).body.code).toBe('refund_changed')
  const stranger = await signedIn(app, '0900000088')
  await stranger
    .post(`${path(leaseId)}/refund`)
    .send({ amount: 700_000 })
    .expect(404)
  const answers = await Promise.all([refund(700_000), refund(700_000)])
  expect(answers.map(({ status }) => status).sort()).toEqual([204, 409])
  expect(await open()).toEqual([])
  expect(await sumOfPayments(leaseId)).toBe(0)

  const { payments } = await invoice(agent, id)
  expect(payments).toMatchObject([
    { method: 'refund', amount: -700_000 },
    { method: 'transfer', amount: 700_000 },
  ])
  const takeBack = (paymentId: string) => agent.post(`/api/invoices/${id}/payments/${paymentId}/undo`)
  expect((await takeBack(payments[1].id).expect(409)).body.code).toBe('refunded')
  await takeBack(payments[0].id).expect(204)
  expect(await open()).toMatchObject([{ amount: 700_000 }])
  await takeBack(payments[1].id).expect(204)
  expect(await open()).toEqual([])
})

test('late money on the last bill goes back too, when that bill had paid an older debt', async () => {
  const { leaseId } = await letRoom(agent, m2, { deposit: 1_000_000 })
  const old = await makeBill(agent, m2, leaseId)
  await moveOut(agent, leaseId, end(LEFT, 1116, 59))
  const last = (await row(agent, m1, leaseId)).invoice.id
  const transfer = (id: string, amount: number) =>
    db.query(
      `INSERT INTO payments (property_id, invoice_id, amount, method, paid_on)
       SELECT property_id, id, $2, 'transfer', $3 FROM invoices WHERE id = $1`,
      [id, amount, today()],
    )
  await transfer(old, (await invoice(agent, old)).left)
  await transfer(last, 500_000)
  await agent
    .post(`${path(leaseId)}/refund`)
    .send({ amount: 500_000 })
    .expect(204)
  const { payments } = await invoice(agent, last)
  expect(payments[0]).toMatchObject({ method: 'refund', amount: -500_000 })
  // Also money on another bill stays while something of it went back.
  const first = (await invoice(agent, old)).payments.find(
    ({ method }: { method: string }) => method === 'transfer',
  )
  const takeBack = agent.post(`/api/invoices/${old}/payments/${first.id}/undo`)
  expect((await takeBack.expect(409)).body.code).toBe('refunded')
})
