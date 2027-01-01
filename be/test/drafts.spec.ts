import { randomUUID } from 'node:crypto'
import { jest } from '@jest/globals'
import type { NestExpressApplication } from '@nestjs/platform-express'
import type { DataSource } from 'typeorm'
import { AI_CLIENT, type AiClient } from '../src/modules/ai/ai.client'
import { type Agent, letRoom, m1, m2, makeBill, setPrices } from './billing-support'
import { signedIn, startApp } from './support'

const write = jest.fn<AiClient['write']>()
const answer = (text: string) => ({ text, model: 'test-model', inputTokens: 10, outputTokens: 5 })

let app: NestExpressApplication
let db: DataSource
let stop: () => Promise<void>
let agent: Agent
let room: Awaited<ReturnType<typeof letRoom>>
let bill: string

beforeAll(async () => {
  ;({ app, db, stop } = await startApp((builder) => builder.overrideProvider(AI_CLIENT).useValue({ write })))
  agent = await signedIn(app, '0900000001')
  await setPrices(agent, db)
  room = await letRoom(agent, m2)
  const older = await makeBill(agent, m2, room.leaseId, 1086, 57)
  bill = await makeBill(agent, m1, room.leaseId, 1172, 64)
  const cash = { paymentId: randomUUID(), amount: 2_486_000 }
  await agent.post(`/api/invoices/${older}/cash`).send(cash).expect(204)
})
afterAll(() => stop?.())
beforeEach(() => {
  write.mockReset()
  write.mockRejectedValue(new Error('not asked for'))
})

const draft = async (kind: string, body: object, status = 200) =>
  (await agent.post(`/api/drafts/${kind}`).send(body).expect(status)).body
/** Everything that left for the provider. */
const sent = () => write.mock.calls.flat().join('\n')
const lastReason = async () =>
  (await db.query('SELECT reason FROM ai_runs ORDER BY created_at DESC LIMIT 1'))[0].reason

test('a reminder names the whole debt, and the provider learns nothing about the person', async () => {
  const text = `Em ơi, phòng ${room.code} còn 3.486.000đ nhé. {link}`
  write.mockResolvedValueOnce(answer(text))
  expect(await draft('reminder', { invoiceId: bill })).toEqual({ text, source: 'ai' })
  expect(sent()).toContain('3.486.000đ')
  expect(sent()).toContain('500.000đ còn thiếu')
  const { phone, token } = (await agent.get(`/api/invoices/${bill}`)).body
  for (const secret of [phone, token, 'Nguyễn', 'http']) expect(sent()).not.toContain(secret)
})

test.each([
  [
    'a number of its own',
    (code: string) => `Phòng ${code} còn 3.486.000đ, phạt 50.000đ. {link}`,
    'unknown_number',
  ],
  ['only a part of the debt', (code: string) => `Phòng ${code} còn 500.000đ. {link}`, 'missing_fact'],
  ['no link', (code: string) => `Phòng ${code} còn 3.486.000đ.`, 'missing_fact'],
  [
    'an amount in words',
    (code: string) => `Phòng ${code} còn 3.486.000đ, hơn ba triệu. {link}`,
    'unknown_number',
  ],
])('a reminder with %s is replaced by the template', async (_, text, reason) => {
  write.mockResolvedValueOnce(answer(text(room.code)))
  const result = await draft('reminder', { invoiceId: bill })
  expect(result.source).toBe('template')
  expect(result.text).toContain('3.486.000đ (gồm 500.000đ còn thiếu tháng')
  expect(result.text).toContain('{link}')
  expect(await lastReason()).toBe(reason)
})

test('trying again changes the template too', async () => {
  const texts = []
  for (const attempt of [0, 1, 2]) texts.push((await draft('reminder', { invoiceId: bill, attempt })).text)
  expect(new Set(texts).size).toBe(3)
})

test('nobody is reminded of a bill that is paid, or that belongs to another house', async () => {
  const paid = await letRoom(agent, m1)
  const id = await makeBill(agent, m1, paid.leaseId, 1086, 57)
  await agent
    .post(`/api/invoices/${id}/cash`)
    .send({ paymentId: randomUUID(), amount: 2_986_000 })
    .expect(204)
  expect(await draft('reminder', { invoiceId: id }, 409)).toEqual({ code: 'nothing_owed' })
  const stranger = await signedIn(app, '0900000002')
  await stranger.post('/api/drafts/reminder').send({ invoiceId: bill }).expect(404)
  await stranger.post('/api/drafts/listing').send({ roomId: room.roomId, place: 'zalo' }).expect(404)
  expect(write).not.toHaveBeenCalled()
})

test('a listing keeps the words of the person and refuses phone numbers and links', async () => {
  const body = { roomId: room.roomId, place: 'facebook', details: 'Phòng 16 m2\nCó chỗ để xe' }
  const { text } = await draft('listing', body)
  expect(text).toContain(`Cho thuê phòng ${room.code}`)
  expect(text).toContain('- Giá: 2.500.000đ/tháng')
  expect(text).toContain('- Có chỗ để xe')
  expect((await draft('listing', { ...body, place: 'zalo' })).text).toContain('Phòng 16 m2, Có chỗ để xe.')
  write.mockClear()
  for (const [details, code] of [
    ['Gọi 0900 000 111', 'phone_in_text'],
    ['Gọi +84.900.000.111 nhé', 'phone_in_text'],
    ['Xem www.nha.example', 'link_in_text'],
  ])
    expect((await draft('listing', { ...body, details }, 400)).fields).toEqual({ details: code })
  expect(write).not.toHaveBeenCalled()
})

test('a summary has the figures of the overview', async () => {
  const overview = (await agent.get(`/api/overview/${m1}`)).body
  const dong = (value: number) => `${new Intl.NumberFormat('vi-VN').format(value)}đ`
  const { text, source } = await draft('summary', { period: m1 })
  expect(source).toBe('template')
  for (const value of [overview.due, overview.received, overview.left]) expect(text).toContain(dong(value))
  expect(text).toContain('hơn tháng trước')
  expect(text).not.toMatch(/undefined|null|NaN/)
  const good = `Đã thu ${dong(overview.received)}, lời ${dong(overview.received)}.`
  write.mockResolvedValueOnce(answer(good))
  expect(await draft('summary', { period: m1 })).toEqual({ text: good, source: 'ai' })
  expect(await draft('summary', { period: '2020-01' }, 409)).toEqual({ code: 'nothing_to_tell' })
})

// Last, because nothing is asked after it.
test('after the limit of a day, the provider is not asked any more', async () => {
  await db.query(
    `INSERT INTO ai_runs (purpose, status, model, duration_ms) SELECT 'check', 'ai', 'test-model', 1 FROM generate_series(1, 100)`,
  )
  expect((await draft('reminder', { invoiceId: bill })).source).toBe('template')
  expect(write).not.toHaveBeenCalled()
  expect(await lastReason()).toBe('limit')
})
