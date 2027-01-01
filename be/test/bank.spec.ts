import { createHmac } from 'node:crypto'
import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import type { DataSource } from 'typeorm'
import { BANK_CLIENT, type IncomingTransfer } from '../src/modules/bank/bank.client'
import { BankService } from '../src/modules/bank/bank.service'
import { InvoicesService } from '../src/modules/invoices/invoices.service'
import { type Agent, invoice, letRoom, m1, m2, makeBill, setPrices } from './billing-support'
import { SEPAY_WEBHOOK_SECRET, signedIn, startApp } from './support'

const ACCOUNT = '0900000001'
let app: NestExpressApplication
let db: DataSource
let stop: () => Promise<void>
let agent: Agent
let listed: IncomingTransfer[] = []

beforeAll(async () => {
  const client = { incoming: async () => listed }
  ;({ app, db, stop } = await startApp((b) => b.overrideProvider(BANK_CLIENT).useValue(client)))
  agent = await signedIn(app, '0900000001')
  await setPrices(agent, db)
  const account = { bin: '970422', number: ACCOUNT, name: 'NGUYEN VAN MAU' }
  await agent.put('/api/settings/account').send(account).expect(204)
})
afterAll(() => stop?.())

let nextId = 1000
const message = (amount: number, content: string, change = {}) => ({
  id: ++nextId,
  gateway: 'MBBank',
  transactionDate: '2027-01-04 23:30:08',
  accountNumber: ACCOUNT,
  subAccount: '',
  code: null,
  content,
  transferType: 'in',
  description: content,
  transferAmount: amount,
  accumulated: 0,
  referenceCode: `FT${nextId}`,
  ...change,
})

const send = (body: object | string, { secret = SEPAY_WEBHOOK_SECRET, age = 0, signed = body } = {}) => {
  const text = (value: object | string) => (typeof value === 'string' ? value : JSON.stringify(value))
  const timestamp = String(Math.floor(Date.now() / 1000) - age)
  const hash = createHmac('sha256', secret)
    .update(`${timestamp}.${text(signed)}`)
    .digest('hex')
  return request(app.getHttpServer())
    .post('/api/bank/sepay')
    .set('Content-Type', 'application/json')
    .set('X-SePay-Signature', `sha256=${hash}`)
    .set('X-SePay-Timestamp', timestamp)
    .send(text(body))
}
const bill = async () => {
  const { leaseId } = await letRoom(agent, m1)
  return invoice(agent, await makeBill(agent, m1, leaseId))
}
const unclear = async () => (await agent.get('/api/bank').expect(200)).body.unclear
const transactions = async (content: string) =>
  (await db.query('SELECT count(*)::int FROM bank_transactions WHERE content = $1', [content]))[0].count

test('the same message three times records one payment', async () => {
  const { id, code, total } = await bill()
  const body = message(total, `MBVCB.1 ${code} chuyen tien`)
  const answers = await Promise.all([1, 2, 3].map(() => send(body).expect(200)))
  expect(answers.map(({ text }) => text)).toEqual(Array(3).fill('{"success":true}'))
  const view = await invoice(agent, id)
  expect(view).toMatchObject({ paid: total, left: 0 })
  expect(view.payments).toMatchObject([{ amount: total, method: 'transfer', paidOn: '2027-01-04' }])
})

test('refuses what SePay did not sign, or signed too long ago', async () => {
  const { id, code, total } = await bill()
  const body = message(total, code)
  await send(body, { secret: 'another' }).expect(401)
  await send(body, { signed: { ...body, transferAmount: 1 } }).expect(401)
  await send(body, { age: 301 }).expect(401)
  await send(body, { age: -301 }).expect(401)
  await request(app.getHttpServer()).post('/api/bank/sepay').send(body).expect(401)
  expect((await invoice(agent, id)).paid).toBe(0)
  await send('{"id":', {}).expect(400)
  await send({ ...body, transferAmount: 1.5 }).expect(400)
  await send({ ...body, accountNumber: '123456789' }).expect(422)
})

test('less, more, and the old bill after the new one', async () => {
  const { leaseId } = await letRoom(agent, m2)
  const old = await makeBill(agent, m2, leaseId)
  const { id, code, total, older } = await invoice(agent, await makeBill(agent, m1, leaseId, 1100, 60))
  expect(older).toMatchObject([{ id: old, left: 2_986_000 }])
  await send(message(total - 1000, code)).expect(200)
  expect(await invoice(agent, id)).toMatchObject({ left: 1000 })
  await send(message(1000 + 2_986_000 + 20_000, code)).expect(200)
  expect(await invoice(agent, old)).toMatchObject({ left: 0, paid: 2_986_000 })
  expect(await invoice(agent, id)).toMatchObject({ left: 0, paid: total + 20_000 })
})

test('a code of a bill that was replaced pays the new one', async () => {
  const { id, code } = await bill()
  const change = { label: 'Giảm', amount: -100_000 }
  const { body } = await agent.post(`/api/invoices/${id}/adjust`).send(change).expect(201)
  await send(message(2_886_000, code)).expect(200)
  expect(await invoice(agent, body.id)).toMatchObject({ left: 0, paid: 2_886_000 })
})

test('no code, a wrong one or two tenants wait for a person', async () => {
  const [first, second] = [await bill(), await bill()]
  const both = `${first.code} ${second.code}`
  await send(message(5_972_000, both)).expect(200)
  await send(message(50_000, 'tra tien nuoc', { transferType: 'out' })).expect(200)
  expect(await transactions('tra tien nuoc')).toBe(0)
  const [transaction] = await unclear()
  expect(transaction).toMatchObject({ content: both, amount: 5_972_000, left: 5_972_000 })

  const assign = (invoiceId: string, amount: number) =>
    agent.post(`/api/bank/${transaction.id}/assign`).send({ invoiceId, amount })
  const answers = await Promise.all([1, 2].map(() => assign(first.id, 5_000_000)))
  expect(answers.map(({ status }) => status).sort()).toEqual([204, 409])
  const { payments } = await invoice(agent, first.id)
  await agent.post(`/api/invoices/${first.id}/payments/${payments[0].id}/undo`).expect(204)
  expect((await unclear())[0].left).toBe(5_972_000)
  await assign(first.id, 2_986_000).expect(204)
  await assign(second.id, 2_986_000).expect(204)
  expect(await unclear()).toEqual([])
  expect((await invoice(agent, second.id)).left).toBe(0)
})

test('money that is not rent leaves the list, and can come back', async () => {
  await send(message(70_000, 'me gui')).expect(200)
  const [{ id }] = await unclear()
  await agent.post(`/api/bank/${id}/ignore`).expect(204)
  expect((await agent.get('/api/bank').expect(200)).body).toMatchObject({ unclear: [], ignored: [{ id }] })
  await agent.post(`/api/bank/${id}/restore`).expect(204)
  expect(await unclear()).toMatchObject([{ id }])
  const stranger = await signedIn(app, '0900000002')
  await stranger.post(`/api/bank/${id}/ignore`).expect(404)
  expect((await stranger.get('/api/bank').expect(200)).body.unclear).toEqual([])
  await agent.post(`/api/bank/${id}/ignore`).expect(204)
})

test('the list of the bank adds only what never arrived', async () => {
  const [known, lost, odd] = [await bill(), await bill(), await bill()]
  const transfer = (content: string, change = {}) => ({
    providerId: String(++nextId),
    accountNumber: ACCOUNT,
    amount: 2_986_000,
    content,
    reference: `FT${nextId}`,
    receivedAt: new Date('2027-01-04T16:30:08Z'),
    ...change,
  })
  const body = message(2_986_000, known.code)
  await send(body).expect(200)
  await send(message(2_986_000, `khac ${odd.code}`, { referenceCode: 'FTX' })).expect(200)
  listed = [
    transfer(known.code, { providerId: String(body.id) }),
    // The same money with another ID.
    transfer(known.code, { reference: body.referenceCode }),
    transfer(lost.code),
    // Perhaps the same money, so it waits instead of counting twice.
    transfer(`la ${odd.code}`, { reference: 'FTX' }),
  ]
  await app.get(BankService).check()
  await app.get(BankService).check()
  for (const { id } of [known, lost, odd])
    expect(await invoice(agent, id)).toMatchObject({ paid: 2_986_000, left: 0 })
  expect(await unclear()).toMatchObject([{ content: `la ${odd.code}` }])
  expect((await agent.get('/api/bank').expect(200)).body.checkedAt).not.toBeNull()
})

test('money is kept even when it cannot be recorded', async () => {
  const { code } = await bill()
  const pay = jest.spyOn(app.get(InvoicesService), 'payTransfer').mockRejectedValueOnce(new Error('down'))
  await send(message(2_986_000, `loi ${code}`)).expect(200)
  pay.mockRestore()
  expect((await unclear()).map(({ content }: { content: string }) => content)).toContain(`loi ${code}`)
})
