import { randomUUID } from 'node:crypto'
import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import type { DataSource } from 'typeorm'
import { findCodes, newCode } from '../src/modules/invoices/code'
import { type Agent, invoice, letRoom, m1, m2, makeBill, row, setPrices } from './billing-support'
import { PASSWORD, signedIn, startApp } from './support'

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

const cash = (id: string, amount: number, paymentId: string = randomUUID()) =>
  agent.post(`/api/invoices/${id}/cash`).send({ paymentId, amount })
const undo = (id: string, paymentId: string) => agent.post(`/api/invoices/${id}/payments/${paymentId}/undo`)

test('cash in two parts, and one of them taken back', async () => {
  const { leaseId } = await letRoom(agent, m1)
  const id = await makeBill(agent, m1, leaseId)
  await cash(id, 1_000_000).expect(204)
  expect(await invoice(agent, id)).toMatchObject({ total: 2_986_000, paid: 1_000_000, left: 1_986_000 })
  expect((await cash(id, 1_986_001).expect(400)).body.fields).toEqual({ amount: 'above_left' })
  await cash(id, 1_986_000).expect(204)
  const unpaid = (await agent.get('/api/invoices/unpaid').expect(200)).body
  expect(unpaid.map((one: { id: string }) => one.id)).not.toContain(id)

  const [last] = (await invoice(agent, id)).payments
  await undo(id, last.id).expect(204)
  expect((await undo(id, last.id).expect(409)).body.code).toBe('payment_undone')
  const view = await invoice(agent, id)
  expect(view).toMatchObject({ paid: 1_000_000, left: 1_986_000 })
  expect(view.payments).toMatchObject([
    { amount: 1_986_000, method: 'cash', isUndone: true },
    { amount: 1_000_000, method: 'cash', isUndone: false },
  ])
  const [{ count }] = await db.query('SELECT count(*)::int FROM payments WHERE invoice_id = $1', [id])
  expect(count).toBe(3)
})

test('a second tap or a lost answer records the cash once', async () => {
  const { leaseId } = await letRoom(agent, m1)
  const id = await makeBill(agent, m1, leaseId)
  const paymentId = randomUUID()
  await Promise.all([1, 2, 3].map(() => cash(id, 500_000, paymentId).expect(204)))
  expect((await invoice(agent, id)).paid).toBe(500_000)
  const answers = await Promise.all([1, 2].map(() => cash(id, 2_486_000)))
  expect(answers.map(({ status }) => status).sort()).toEqual([204, 400])
})

test('a bill with money cannot be changed or taken back', async () => {
  const { leaseId } = await letRoom(agent, m1)
  const id = await makeBill(agent, m1, leaseId)
  await cash(id, 1000).expect(204)
  const adjust = () => agent.post(`/api/invoices/${id}/adjust`).send({ label: 'Giảm', amount: -1000 })
  expect((await adjust().expect(409)).body.code).toBe('invoice_paid')
  expect((await agent.post(`/api/invoices/${id}/void`).expect(409)).body.code).toBe('invoice_paid')
  await undo(id, (await invoice(agent, id)).payments[0].id).expect(204)
  await adjust().expect(201)
})

test('a bill from last month that is not paid is collected with the new one', async () => {
  const { leaseId } = await letRoom(agent, m2)
  const old = await makeBill(agent, m2, leaseId)
  await cash(old, 2_000_000).expect(204)
  const id = await makeBill(agent, m1, leaseId, 1100, 60)
  const view = await invoice(agent, id)
  expect(view.older).toEqual([{ id: old, month: m2, left: 986_000 }])
  expect(view.message).toContain(new Intl.NumberFormat('vi-VN').format(view.left + 986_000))
  expect(view.message).toContain('(gồm 986.000đ còn thiếu tháng')
  expect(view.message).toMatch(/^Chào em Thử, tiền trọ phòng \d+ tháng/)
  expect(view.message).toContain('{link}')
})

test('what was paid too much is taken off the next bill, once', async () => {
  const { leaseId } = await letRoom(agent, m2)
  const old = await makeBill(agent, m2, leaseId)
  // Only a transfer can bring too much. Cash is limited to what is left.
  await db.query(
    `INSERT INTO payments (property_id, invoice_id, amount, method, paid_on)
     SELECT property_id, id, total + 50500, 'transfer', now() FROM invoices WHERE id = $1`,
    [old],
  )
  const id = await makeBill(agent, m1, leaseId, 1172, 64)
  const view = await invoice(agent, id)
  expect(view.total).toBe(2_986_000 - 50_500)
  expect(view.lines.at(-1)).toMatchObject({ kind: 'credit', amount: -50_500 })
  expect((await undo(old, (await invoice(agent, old)).payments[0].id).expect(409)).body.code).toBe(
    'credit_used',
  )

  const change = { label: 'Cúp nước', amount: -100_000 }
  const { body } = await agent.post(`/api/invoices/${id}/adjust`).send(change).expect(201)
  expect((await invoice(agent, body.id)).total).toBe(2_886_000 - 50_500)
  await agent.post(`/api/invoices/${body.id}/void`).expect(204)
  expect((await row(agent, m1, leaseId)).bill.total).toBe(2_986_000 - 50_500)
})

test('a new bill has to be sent again', async () => {
  const { leaseId } = await letRoom(agent, m1)
  const id = await makeBill(agent, m1, leaseId)
  expect((await invoice(agent, id)).sentAt).toBeNull()
  await agent.post(`/api/invoices/${id}/sent`).expect(204)
  const { sentAt, code, token } = await invoice(agent, id)
  expect(sentAt).not.toBeNull()
  expect(code).toMatch(/^NT[A-Z0-9]{8}$/)
  expect(token).toMatch(/^[\w-]{22}$/)
  const change = { label: 'Thu thêm', amount: 1000 }
  const { body } = await agent.post(`/api/invoices/${id}/adjust`).send(change).expect(201)
  const replacement = await invoice(agent, body.id)
  expect(replacement.sentAt).toBeNull()
  expect([replacement.code, replacement.token]).not.toEqual([code, token])
})

test('finds the code in what banks make of it, and no wrong one', () => {
  const code = newCode()
  const spaced = `${code.slice(0, 5)} ${code.slice(5)}`.toLowerCase()
  expect(findCodes(`MBVCB.123 ${spaced} chuyen tien FT27002`)).toEqual([code])
  expect(findCodes(`THANH TOANNT${code}`)).toEqual([code])
  expect(findCodes(`${code} ${code}`)).toEqual([code])
  for (let place = 2; place < code.length; place++) {
    const wrong = [...code]
    wrong[place] = wrong[place] === 'A' ? 'C' : 'A'
    expect(findCodes(wrong.join(''))).toEqual([])
    const swapped = [...code]
    ;[swapped[place - 1], swapped[place]] = [swapped[place] as string, swapped[place - 1] as string]
    if (place > 2 && swapped.join('') !== code) expect(findCodes(swapped.join(''))).toEqual([])
  }
  expect(findCodes('tien phong thang 1')).toEqual([])
})

test('only the support person changes where the money goes', async () => {
  const account = { bin: '970422', number: '0900 000 001', name: 'Nguyễn Văn Mẫu' }
  await agent.put('/api/settings/account').send(account).expect(204)
  expect((await agent.get('/api/settings').expect(200)).body.account).toEqual({
    bin: '970422',
    bank: 'MB Bank',
    number: '0900000001',
    name: 'NGUYEN VAN MAU',
  })
  const { body: added } = await agent
    .post('/api/users')
    .send({ name: 'Mẹ', phone: '0900000009', role: 'owner' })
    .expect(201)
  const owner = request.agent(app.getHttpServer())
  await owner
    .post('/api/auth/sign-in')
    .send({ phone: '0900000009', password: added.temporaryPassword })
    .expect(204)
  await owner.post('/api/auth/password').send({ password: PASSWORD }).expect(204)
  await owner.put('/api/settings/account').send(account).expect(403)

  const other = await signedIn(app, '0900000003')
  const taken = await other.put('/api/settings/account').send(account).expect(400)
  expect(taken.body.fields).toEqual({ number: 'account_taken' })
})

test('the text needs the link, and only words that exist', async () => {
  const save = (message: string) => agent.put('/api/settings/message').send({ message })
  expect((await save('Chào {tên}').expect(400)).body.fields).toEqual({ message: 'link_missing' })
  expect((await save('Chào {ten} {link}').expect(400)).body.fields).toEqual({ message: 'unknown_word' })
  await save('Phòng {phòng}: {tiền} {link}').expect(204)
  const { leaseId } = await letRoom(agent, m1)
  const id = await makeBill(agent, m1, leaseId)
  expect((await invoice(agent, id)).message).toMatch(/^Phòng \d+: 2\.986\.000đ \{link\}$/)
})

test('another property cannot see or move the money', async () => {
  const { leaseId } = await letRoom(agent, m1)
  const id = await makeBill(agent, m1, leaseId)
  await cash(id, 1000).expect(204)
  const { payments } = await invoice(agent, id)
  const stranger = await signedIn(app, '0900000004')
  expect((await stranger.get('/api/invoices/unpaid').expect(200)).body).toEqual([])
  await stranger.post(`/api/invoices/${id}/cash`).send({ paymentId: randomUUID(), amount: 1 }).expect(404)
  await stranger.post(`/api/invoices/${id}/sent`).expect(404)
  await stranger.post(`/api/invoices/${id}/payments/${payments[0].id}/undo`).expect(404)
  // A payment of another bill does not fit either.
  const second = await makeBill(agent, m1, (await letRoom(agent, m1)).leaseId)
  await undo(second, payments[0].id).expect(404)
  expect((await invoice(agent, id)).paid).toBe(1000)
})
