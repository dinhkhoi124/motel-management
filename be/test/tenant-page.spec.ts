import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import type { DataSource } from 'typeorm'
import { crc16, qrPng, vietQr } from '../src/modules/tenant-page/vietqr'
import { type Agent, invoice, letRoom, m1, m2, makeBill, setPrices } from './billing-support'
import { signedIn, startApp } from './support'

let app: NestExpressApplication
let db: DataSource
let stop: () => Promise<void>
let agent: Agent

beforeAll(async () => {
  ;({ app, db, stop } = await startApp())
  agent = await signedIn(app, '0900000001')
  await setPrices(agent, db)
  const account = { bin: '970422', number: '0900000001', name: 'NGUYEN VAN MAU' }
  await agent.put('/api/settings/account').send(account).expect(204)
})
afterAll(() => stop?.())

const open = (token: string) => request(app.getHttpServer()).get(`/h/${token}`)

test('shows the bill and where to pay, and nothing about the tenant', async () => {
  const { leaseId } = await letRoom(agent, m2, { name: 'Trần Thị Kín', phone: '0911222333' })
  await makeBill(agent, m2, leaseId)
  const { token, code, left } = await invoice(agent, await makeBill(agent, m1, leaseId, 1100, 60))
  const { text, headers } = await open(token).expect(200)
  const due = new Intl.NumberFormat('vi-VN').format(left + 2_986_000)
  for (const shown of [`${due}đ`, code, 'MB Bank', '0900000001', 'Còn thiếu tháng', 'data:image/png;base64,'])
    expect(text).toContain(shown)
  for (const hidden of ['Kín', '0911222333', leaseId]) expect(text).not.toContain(hidden)
  expect(headers['x-robots-tag']).toContain('noindex')
  expect(headers['cache-control']).toBe('no-store')
  expect(headers['content-security-policy']).toContain("default-src 'none'")
})

test('a paid bill has no QR code, and a voided one no amount', async () => {
  const { leaseId } = await letRoom(agent, m1)
  const { id, token, total, code } = await invoice(agent, await makeBill(agent, m1, leaseId))
  await db.query(
    `INSERT INTO payments (property_id, invoice_id, amount, method, paid_on)
     SELECT property_id, id, total, 'cash', now() FROM invoices WHERE id = $1`,
    [id],
  )
  const paid = (await open(token).expect(200)).text
  expect(paid).toContain('Đã đóng đủ')
  expect(paid).not.toContain(code)
  await db.query('DELETE FROM payments WHERE invoice_id = $1', [id])
  await agent.post(`/api/invoices/${id}/void`).expect(204)
  const voided = (await open(token).expect(200)).text
  expect(voided).toContain('Hóa đơn này đã hủy')
  expect(voided).not.toContain(new Intl.NumberFormat('vi-VN').format(total))
})

test('a wrong link tells nothing, and text cannot become markup', async () => {
  expect((await open('sai').expect(404)).text).toContain('Không tìm thấy hóa đơn')
  const { leaseId } = await letRoom(agent, m1)
  const id = await makeBill(agent, m1, leaseId)
  const change = { label: '<script>alert(1)</script>', amount: 1000 }
  const { body } = await agent.post(`/api/invoices/${id}/adjust`).send(change).expect(201)
  const { text } = await open((await invoice(agent, body.id)).token).expect(200)
  expect(text).not.toContain('<script>alert')
  expect(text).toContain('&#60;script&#62;alert')
})

test('the text of the QR code is what banks expect', () => {
  const text = vietQr({ bin: '970422', account: '0900000001', amount: 2_986_000, content: 'NTK7M4QXR3' })
  expect(text).toMatch(
    /^00020101021238540010A00000072701240006970422011009000000010208QRIBFTTA5303704540729860005802VN62140810NTK7M4QXR36304[0-9A-F]{4}$/,
  )
  // The test value of CRC-16/CCITT-FALSE.
  expect(crc16('123456789')).toBe('29B1')
  expect(qrPng(text).subarray(1, 4).toString()).toBe('PNG')
})
