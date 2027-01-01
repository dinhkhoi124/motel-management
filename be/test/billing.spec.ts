import type { NestExpressApplication } from '@nestjs/platform-express'
import type { DataSource } from 'typeorm'
import { addMonths, lastDay, today } from '../src/dates'
import { highUsage } from '../src/modules/billing/usage'
import { signedIn, startApp } from './support'

let app: NestExpressApplication
let db: DataSource
let stop: () => Promise<void>
let agent: Awaited<ReturnType<typeof signedIn>>

// Bills for the last three months, whatever the day of the test run is.
const now = today().slice(0, 7)
const [m3, m2, m1] = [-3, -2, -1].map((count) => addMonths(now, count)) as [string, string, string]
const PRICES = { electricity: 3500, water: 15_000, trash: 30_000, internet: 50_000 }

beforeAll(async () => {
  ;({ app, db, stop } = await startApp())
  agent = await signedIn(app, '0900000001')
  await agent
    .put('/api/prices')
    .send({ month: m1, ...PRICES })
    .expect(204)
  // Prices cannot be set for the past, so the older ones are put there directly.
  await db.query('UPDATE price_lists SET starts_on = $1', [`${m3}-01`])
})
afterAll(() => stop?.())

let next = 100
/** A tenant who has lived there for long, and has paid until the end of the month before `first`. */
async function letRoom(first: string, change = {}) {
  const code = String(++next)
  const room = { code, rent: 2_500_000, electricity: 1000, water: 50 }
  const roomId = (await agent.post('/api/rooms').send(room).expect(201)).body.id
  const lease = {
    roomId,
    name: 'Nguyễn Văn Thử',
    phone: '0900000111',
    address: 'em',
    occupants: 2,
    startedOn: '2025-03-01',
    endsOn: '2030-02-28',
    rent: 2_500_000,
    deposit: 0,
    readOn: lastDay(addMonths(first, -1)),
    electricity: 1000,
    water: 50,
    ...change,
  }
  const leaseId = (await agent.post('/api/leases').send(lease).expect(201)).body.id
  return { code, roomId, leaseId }
}
const numbers = (electricity: number | null, water: number | null, change = {}) => ({
  electricity,
  water,
  electricityReplaced: false,
  waterReplaced: false,
  electricityUsed: null,
  waterUsed: null,
  revision: 0,
  ...change,
})
const save = (month: string, leaseId: string, body: object) =>
  agent.put(`/api/billing/${month}/readings/${leaseId}`).send(body)
const row = async (month: string, leaseId: string) =>
  (await agent.get(`/api/billing/${month}`).expect(200)).body.rows.find(
    (one: { leaseId: string }) => one.leaseId === leaseId,
  )
const create = (month: string, ...bills: { leaseId: string; total: number }[]) =>
  agent.post(`/api/billing/${month}/invoices`).send({ bills })
/** Reads the meters and makes the bill, and gives its ID. */
async function bill(month: string, leaseId: string, electricity: number, water: number): Promise<string> {
  const { body } = await save(month, leaseId, numbers(electricity, water)).expect(200)
  await create(month, { leaseId, total: body.bill.total }).expect(201)
  return (await row(month, leaseId)).invoice.id
}
const invoice = async (id: string) => (await agent.get(`/api/invoices/${id}`).expect(200)).body
const end = (leaseId: string, endedOn: string, electricity: number, water: number) =>
  agent.post(`/api/leases/${leaseId}/end`).send({ endedOn, electricity, water })

test('from the meters to the bill, and on to the next month', async () => {
  const { leaseId, code } = await letRoom(m2)
  expect(await row(m2, leaseId)).toMatchObject({ from: { electricity: 1000, water: 50 }, bill: null })
  const half = (await save(m2, leaseId, numbers(1086, null)).expect(200)).body
  expect(half).toMatchObject({ used: { electricity: 86, water: null }, bill: null, reading: { revision: 1 } })
  const { body } = await save(m2, leaseId, numbers(1086, 57, { revision: 1 })).expect(200)
  expect(body.bill.total).toBe(2_986_000)

  expect((await create(m2, { leaseId, total: 2_986_000 }).expect(201)).body).toEqual({ created: 1 })
  // A second press, or a second phone.
  expect((await create(m2, { leaseId, total: 2_986_000 }).expect(201)).body).toEqual({ created: 0 })

  const { id } = (await row(m2, leaseId)).invoice
  expect(await invoice(id)).toMatchObject({
    room: code,
    name: 'Nguyễn Văn Thử',
    month: m2,
    dueOn: `${m1}-05`,
    total: 2_986_000,
    voidedAt: null,
    lines: [
      { kind: 'rent', amount: 2_500_000 },
      { kind: 'electricity', from: 1000, to: 1086, quantity: 86, unitPrice: 3500, amount: 301_000 },
      { kind: 'water', from: 50, to: 57, quantity: 7, unitPrice: 15_000, amount: 105_000 },
      { kind: 'trash', amount: 30_000 },
      { kind: 'internet', amount: 50_000 },
    ],
  })
  expect(await row(m1, leaseId)).toMatchObject({ from: { electricity: 1086, water: 57 }, unbilled: null })
  expect((await save(m2, leaseId, numbers(1, 1)).expect(409)).body.code).toBe('already_billed')
})

test('only the months after the last one on paper are asked for', async () => {
  const { leaseId } = await letRoom(m2)
  expect(await row(m3, leaseId)).toBeUndefined()
  expect((await row(m1, leaseId)).unbilled).toBe(m2)
  await bill(m1, leaseId, 1010, 51)
  expect(await row(m2, leaseId)).toMatchObject({ isLocked: true, bill: null })
  expect((await save(m2, leaseId, numbers(1, 1)).expect(409)).body.code).toBe('already_billed')
})

test('two phones that type other numbers do not overwrite each other', async () => {
  const { leaseId } = await letRoom(m1)
  await save(m1, leaseId, numbers(1100, null)).expect(200)
  const answer = await save(m1, leaseId, numbers(1200, null)).expect(409)
  expect(answer.body).toMatchObject({ code: 'reading_changed', current: { electricity: 1100, revision: 1 } })
  // The same numbers again are no conflict: the answer to the first try got lost.
  await save(m1, leaseId, numbers(1100, null)).expect(200)
  await Promise.all([1, 2, 3].map((n) => save(m1, leaseId, numbers(1200 + n, 60, { revision: 1 }))))
  expect((await row(m1, leaseId)).reading.revision).toBe(2)
})

test('a number that changed after the check stops all bills', async () => {
  const a = await letRoom(m1)
  const b = await letRoom(m1)
  const first = (await save(m1, a.leaseId, numbers(1100, 55)).expect(200)).body.bill.total
  const second = (await save(m1, b.leaseId, numbers(1100, 55)).expect(200)).body.bill.total
  await save(m1, b.leaseId, numbers(1101, 55, { revision: 1 })).expect(200)
  const bills = [
    { leaseId: a.leaseId, total: first },
    { leaseId: b.leaseId, total: second },
  ]
  expect((await create(m1, ...bills).expect(409)).body.code).toBe('bills_changed')
  expect((await row(m1, a.leaseId)).invoice).toBeNull()
})

test('two phones that make the same bills at once make them once', async () => {
  const { leaseId } = await letRoom(m1)
  const { total } = (await save(m1, leaseId, numbers(1100, 55)).expect(200)).body.bill
  const answers = await Promise.all([1, 2, 3].map(() => create(m1, { leaseId, total }).expect(201)))
  expect(answers.map(({ body }) => body.created).sort()).toEqual([0, 0, 1])
})

test('a lower number makes no bill, and a replaced meter asks what was used', async () => {
  const { leaseId } = await letRoom(m2)
  const lower = (await save(m2, leaseId, numbers(12, 55)).expect(200)).body
  expect(lower).toMatchObject({ used: { electricity: -988 }, bill: null })
  const replaced = { electricityReplaced: true, revision: 1 }
  expect((await save(m2, leaseId, numbers(12, 55, replaced)).expect(200)).body.bill).toBeNull()
  const body = numbers(12, 55, { ...replaced, electricityUsed: 90, revision: 2 })
  const { total } = (await save(m2, leaseId, body).expect(200)).body.bill
  expect(total).toBe(2_970_000)
  await create(m2, { leaseId, total }).expect(201)
  expect((await row(m1, leaseId)).from).toEqual({ electricity: 12, water: 55 })
})

test('each tenant of a month gets a bill, with the numbers from when they moved', async () => {
  const { leaseId, roomId } = await letRoom(m1)
  await end(leaseId, `${m1}-10`, 1030, 52).expect(204)
  const before = await row(m1, leaseId)
  expect(before).toMatchObject({ leftOn: `${m1}-10`, used: { electricity: 30, water: 2 } })
  expect(before.bill.lines[0]).toMatchObject({ kind: 'rent', quantity: 10 })
  expect((await save(m1, leaseId, numbers(1, 1)).expect(409)).body.code).toBe('moved_out')
  await create(m1, { leaseId, total: before.bill.total }).expect(201)

  const lease = { roomId, name: 'Trần Thị Mẫu', phone: '0900000222', address: 'chị', occupants: 1 }
  const dates = { startedOn: `${m1}-20`, readOn: `${m1}-20`, endsOn: '2030-01-01' }
  const values = { ...lease, ...dates, rent: 2_600_000, deposit: 0, electricity: 1031, water: 52 }
  const newId = (await agent.post('/api/leases').send(values).expect(201)).body.id
  expect((await row(m1, newId)).from).toEqual({ electricity: 1031, water: 52 })
  const id = await bill(m1, newId, 1040, 53)
  expect((await invoice(id)).lines[0]).toMatchObject({ quantity: Number(lastDay(m1).slice(8)) - 19 })
})

test('somebody who leaves after their bill was made gets it corrected', async () => {
  const { leaseId } = await letRoom(m1)
  const id = await bill(m1, leaseId, 1050, 55)
  await end(leaseId, lastDay(m1), 1060, 56).expect(204)
  expect((await row(m1, leaseId)).isOutdated).toBe(true)
  await agent.post(`/api/invoices/${id}/void`).expect(204)
  expect(await row(m1, leaseId)).toMatchObject({ isOutdated: false, used: { electricity: 60, water: 6 } })
})

test('what was used until the move-out is billed once', async () => {
  const { leaseId } = await letRoom(m2)
  await end(leaseId, `${m1}-03`, 1050, 55).expect(204)
  for (const [month, used] of [
    [m2, 50],
    [m1, 0],
  ] as const) {
    const view = await row(month, leaseId)
    expect(view.used.electricity).toBe(used)
    await create(month, { leaseId, total: view.bill.total }).expect(201)
  }
})

test('a discount makes a new bill and keeps the old one', async () => {
  const { leaseId } = await letRoom(m1)
  const id = await bill(m1, leaseId, 1086, 57)
  const adjust = (body: object, old = id) => agent.post(`/api/invoices/${old}/adjust`).send(body)
  const { body } = await adjust({ label: 'Giảm vì cúp nước', amount: -100_500 }).expect(201)
  expect(await invoice(body.id)).toMatchObject({ total: 2_886_000, replacedBy: null })
  expect((await invoice(body.id)).lines.slice(-2)).toMatchObject([
    { kind: 'other', label: 'Giảm vì cúp nước', amount: -100_500 },
    { kind: 'rounding', amount: 500 },
  ])
  expect(await invoice(id)).toMatchObject({ total: 2_986_000, replacedBy: body.id })
  expect((await adjust({ label: 'x', amount: 1 }).expect(409)).body.code).toBe('invoice_voided')
  const tooMuch = await adjust({ label: 'x', amount: -9_000_000 }, body.id).expect(400)
  expect(tooMuch.body.fields).toEqual({ amount: 'above_total' })
  const list = (await agent.get(`/api/invoices/month/${m1}`).expect(200)).body
  const mine = list.filter((one: { id: string }) => [id, body.id].includes(one.id))
  expect(mine).toMatchObject([{ id: body.id, total: 2_886_000 }])
})

test('taking a bill back opens its numbers again, the newest month first', async () => {
  const { leaseId } = await letRoom(m2)
  const first = await bill(m2, leaseId, 1086, 57)
  const second = await bill(m1, leaseId, 1100, 60)
  const takeBack = (id: string) => agent.post(`/api/invoices/${id}/void`)
  expect((await takeBack(first).expect(409)).body.code).toBe('later_billed')
  await takeBack(second).expect(204)
  expect((await takeBack(second).expect(409)).body.code).toBe('invoice_voided')
  expect(await row(m1, leaseId)).toMatchObject({ invoice: null, reading: { electricity: 1100, water: 60 } })
  const again = (await save(m1, leaseId, numbers(1090, 60, { revision: 1 })).expect(200)).body
  await create(m1, { leaseId, total: again.bill.total }).expect(201)
  const [{ count }] = await db.query(
    "SELECT count(*)::int FROM meter_readings WHERE lease_id = $1 AND kind = 'monthly'",
    [leaseId],
  )
  expect(count).toBe(2)
})

test('the total of every bill equals its lines', async () => {
  const rows = await db.query(
    `SELECT invoices.id FROM invoices JOIN invoice_lines ON invoice_id = invoices.id
      GROUP BY invoices.id HAVING sum(amount) <> total`,
  )
  expect(rows).toEqual([])
})

test('the prices of a month with bills are closed', async () => {
  await letRoom(m1).then(({ leaseId }) => bill(m1, leaseId, 1001, 51))
  expect((await agent.get('/api/prices').expect(200)).body.months).not.toContain(m1)
})

test('another property sees and changes nothing', async () => {
  const { leaseId } = await letRoom(m1)
  const id = await bill(m1, leaseId, 1050, 55)
  const stranger = await signedIn(app, '0900000002')
  expect((await stranger.get(`/api/billing/${m1}`).expect(200)).body).toEqual({ hasPrices: false, rows: [] })
  expect((await stranger.get(`/api/invoices/month/${m1}`).expect(200)).body).toEqual([])
  await stranger.get(`/api/invoices/${id}`).expect(404)
  await stranger.post(`/api/invoices/${id}/void`).expect(404)
  await stranger.post(`/api/invoices/${id}/adjust`).send({ label: 'x', amount: 1 }).expect(404)
  await stranger.put(`/api/billing/${m1}/readings/${leaseId}`).send(numbers(1, 1)).expect(404)
  const bills = [{ leaseId, total: 1 }]
  await stranger.post(`/api/billing/${m1}/invoices`).send({ bills }).expect(404)
  for (const month of ['2027-13', 'x', addMonths(now, 1)])
    await agent.get(`/api/billing/${month}`).expect(404)
})

test('names unusual consumption', () => {
  expect(highUsage('electricity', 501, [])).toEqual({ kind: 'electricity', percent: null })
  expect(highUsage('water', 30, [])).toBeNull()
  expect(highUsage('electricity', 140, [900, 100, 100, 100])).toEqual({ kind: 'electricity', percent: 40 })
  expect(highUsage('electricity', 130, [100, 100, 100])).toBeNull()
  expect(highUsage('water', 4, [2])).toBeNull()
  expect(highUsage('water', 9, [0])).toEqual({ kind: 'water', percent: null })
})
