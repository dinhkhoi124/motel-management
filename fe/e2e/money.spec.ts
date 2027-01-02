import { createHmac, randomInt } from 'node:crypto'
import { expect, type Page, test } from '@playwright/test'
import { today } from '../src/format'
import { makeBills } from './billing-support'
import { openSignedIn } from './support'

// The same as in infra/compose.yaml.
const SECRET = 'made-up-secret-for-development'

/** What SePay would send when money arrives. */
async function transfer(page: Page, accountNumber: string, transferAmount: number, content: string) {
  const id = randomInt(1e12)
  const time = { transactionDate: '2027-01-04 09:30:08', transferType: 'in' }
  const data = JSON.stringify({
    id,
    ...time,
    accountNumber,
    transferAmount,
    content,
    referenceCode: `FT${id}`,
  })
  const timestamp = String(Math.floor(Date.now() / 1000))
  const hash = createHmac('sha256', SECRET).update(`${timestamp}.${data}`).digest('hex')
  const headers = { 'Content-Type': 'application/json', 'X-SePay-Timestamp': timestamp }
  const answer = await page.request.post('/api/bank/sepay', {
    data: Buffer.from(data),
    headers: { ...headers, 'X-SePay-Signature': `sha256=${hash}` },
  })
  expect(await answer.json()).toEqual({ success: true })
}

const number = () => `19${randomInt(1e10)}`

test('send two bills, then cash, and take it back', async ({ page, context }) => {
  await openSignedIn(page, '/he-thong')
  await makeBills(page, 2)
  await context.route('https://zalo.me/**', (route) => route.fulfill({ body: 'Zalo' }))
  await page.goto('/viec')
  await expect(page.getByText('Gửi 2 hóa đơn')).toBeVisible()
  await page.getByRole('link', { name: 'Gửi qua Zalo' }).click()
  for (const room of [101, 102]) {
    await expect(page.getByText(`tiền trọ phòng ${room} tháng`)).toBeVisible()
    const zalo = context.waitForEvent('page')
    await page.getByRole('link', { name: 'Chép tin, mở Zalo' }).click()
    expect((await zalo).url()).toBe('https://zalo.me/0900000111')
    await (await zalo).close()
    await page.getByRole('button', { name: `Đã gửi ${room}` }).click()
  }
  await expect(page.getByText('Đã gửi hết hóa đơn')).toBeVisible()

  await page.getByRole('link', { name: 'Xem thu tiền' }).click()
  await page.getByRole('link', { name: 'Phòng 101' }).click()
  const dialog = page.getByRole('dialog')
  await page.getByRole('button', { name: 'Đã thu tiền mặt' }).click()
  await dialog.getByLabel('Số tiền').fill('9000000')
  await dialog.getByRole('button', { name: 'Đã thu' }).click()
  await expect(dialog.getByText('Nhiều hơn số còn thiếu')).toBeVisible()
  await dialog.getByLabel('Số tiền').fill('986000')
  await dialog.getByRole('button', { name: 'Đã thu' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('2.000.000đ').first()).toBeVisible()
  await page.getByRole('button', { name: 'Hoàn tác' }).click()
  await expect(page.getByText('Đã hoàn tác')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Giảm, thu thêm' })).toBeVisible()
})

test('the tenant opens the bill and the transfer is recorded', async ({ page }) => {
  await openSignedIn(page, '/cai-dat/tai-khoan')
  const account = number()
  await page.getByLabel('Số tài khoản').fill(account)
  await page.getByLabel('Chủ tài khoản').fill('Nguyễn Văn Mẫu')
  await page.getByRole('button', { name: 'Lưu tài khoản' }).click()
  await expect(page.getByText('Đã lưu')).toBeVisible()
  const [first, second] = await makeBills(page, 2)
  const { code, token } = await (await page.request.get(`/api/invoices/${first?.id}`)).json()

  await page.goto(`/h/${token}`)
  await expect(page.getByText('NGUYEN VAN MAU')).toBeVisible()
  await expect(page.getByRole('img', { name: 'Mã QR' })).toBeVisible()
  await expect(page.getByText(code)).toBeVisible()
  await transfer(page, account, 2_986_000, `MBVCB ${code} chuyen tien`)
  await page.reload()
  await expect(page.getByText('Đã đóng đủ')).toBeVisible()

  await transfer(page, account, 2_986_000, 'tien phong')
  await page.goto('/thu-tien')
  await expect(page.getByText('Còn 2.986.000đ')).toBeVisible()
  await page.getByRole('button', { name: 'Chưa rõ phòng 1' }).click()
  await page.getByRole('link', { name: 'tien phong' }).click()
  await expect(page.getByText('Khớp số tiền')).toBeVisible()
  await page.getByRole('button', { name: `Phòng ${second?.room}` }).click()
  await page.getByRole('button', { name: 'Ghi đã đóng' }).click()
  await expect(page.getByText('Còn 0đ')).toBeVisible()
  await page.getByRole('button', { name: 'Đã đóng 2' }).click()
  await expect(page.getByRole('link', { name: 'Phòng' })).toHaveCount(3)

  // The tenant of the first room leaves, and then pays once more by mistake.
  const leases = await (await page.request.get('/api/leases')).json()
  const rooms = await (await page.request.get('/api/rooms')).json()
  const roomId = rooms.find((room: { code: string }) => room.code === first?.room).id
  const leaseId = leases.find((lease: { roomId: string }) => lease.roomId === roomId).id
  const end = { endedOn: today(), electricity: 1100, water: 60 }
  const { balance } = await (
    await page.request.post(`/api/move-outs/${leaseId}/preview`, { data: end })
  ).json()
  const left = await page.request.post(`/api/move-outs/${leaseId}`, { data: { ...end, balance } })
  expect(left.status()).toBe(204)
  await transfer(page, account, Math.max(0, -balance) + 500_000, `MBVCB ${code}`)
  await page.goto('/viec')
  await expect(page.getByText('Trả lại tiền cho 1 người đã dọn đi')).toBeVisible()
  await page.goto('/thu-tien')
  await page.getByRole('button', { name: 'Đã trả lại' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Đã trả' }).click()
  await expect(page.getByText('Trả lại người đã dọn đi')).toBeHidden()
})

test('change the text that is sent', async ({ page }) => {
  await openSignedIn(page, '/cai-dat/tin-nhan')
  const text = page.getByLabel('Nội dung')
  await text.fill('Phòng {phòng} {ten}')
  await page.getByRole('button', { name: 'Lưu tin' }).click()
  await expect(page.getByText('Tin cần có {link}')).toBeVisible()
  await text.fill('Phòng {phòng} đóng {tiền} nhé: ')
  await page.getByRole('button', { name: 'link', exact: true }).click()
  await expect(text).toHaveValue('Phòng {phòng} đóng {tiền} nhé: {link}')
  await page.getByRole('button', { name: 'Lưu tin' }).click()
  await expect(page.getByText('Đã lưu')).toBeVisible()
  await expect(page.getByText('Phòng 101 đóng 2.986.000đ nhé')).toBeVisible()
})
