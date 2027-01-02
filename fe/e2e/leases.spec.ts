import { expect, test } from '@playwright/test'
import { today } from '../src/format'
import { openSignedIn } from './support'

test('lets a room, corrects and renews the lease, then the tenant leaves', async ({ page }) => {
  await openSignedIn(page, '/phong')
  const room = { code: '104', rent: 2_500_000, electricity: 1250, water: 87 }
  const { id } = await (await page.request.post('/api/rooms', { data: room })).json()
  await page.goto(`/phong/${id}`)
  await page.getByRole('link', { name: 'Cho thuê' }).click()

  await page.getByLabel('Số CCCD').fill('079000123456')
  const save = page.getByRole('button', { name: 'Lưu hợp đồng' })
  await save.click()
  await expect(page.getByText('Nhập họ tên')).toBeVisible()
  await expect(page.getByText('Nhập số điện thoại')).toBeVisible()
  await expect(page.getByLabel('Số CCCD')).toHaveValue('079000123456')

  await page.getByLabel('Họ tên').fill('Nguyễn Văn Thử')
  await page.getByLabel('Điện thoại').fill('0900000111')
  await save.click()
  await expect(page.getByText('Cần người thuê đồng ý trước khi lưu')).toBeVisible()
  await page.getByLabel('Người thuê đồng ý cho lưu CCCD').check()
  await save.click()
  await expect(page.getByText('•••• 3456')).toBeVisible()
  await expect(page.getByText('2.500.000đ').first()).toBeVisible()

  await page.getByRole('link', { name: 'Sửa hợp đồng' }).click()
  await page.getByLabel('Họ tên').fill('Trần Thị Mẫu')
  await save.click()
  await expect(page.getByText('Trần Thị Mẫu')).toBeVisible()
  // Nothing was typed in the field, so the stored number stays.
  await expect(page.getByText('•••• 3456')).toBeVisible()

  const dialog = page.getByRole('dialog')
  await page.getByRole('button', { name: 'Gia hạn' }).click()
  await dialog.getByLabel('Giá thuê').fill('2700000')
  await dialog.getByRole('button', { name: 'Gia hạn' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('2.700.000đ')).toBeVisible()

  await page.getByRole('button', { name: 'Thêm khoản' }).click()
  await dialog.getByLabel('Tên khoản').fill('Gửi xe')
  await dialog.getByLabel('Số tiền').fill('100000')
  await dialog.getByRole('button', { name: 'Thêm' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('Gửi xe', { exact: true })).toBeVisible()

  // The price of this month decides the last bill.
  const prices = { electricity: 3500, water: 15_000, trash: 30_000, internet: 50_000 }
  await page.request.put('/api/prices', { data: { month: today().slice(0, 7), ...prices } })
  await page.getByRole('link', { name: 'Trả phòng' }).click()
  await page.getByLabel('Số điện cuối').fill('1000')
  await page.getByLabel('Số nước cuối').fill('90')
  await page.getByRole('button', { name: 'Tính tiền cọc' }).click()
  await expect(page.getByText('Nhỏ hơn số lần trước')).toBeVisible()
  await page.getByLabel('Số điện cuối').fill('1300')
  await page.getByLabel('Trừ hư hỏng').fill('50000')
  await page.getByRole('button', { name: 'Tính tiền cọc' }).click()
  await expect(page.getByText('Hư hỏng', { exact: true })).toBeVisible()
  await expect(page.getByText(/^Gửi xe tháng/)).toBeVisible()
  await page.getByRole('button', { name: 'Trả phòng' }).click()
  await expect(page.getByText('Trống từ')).toBeVisible()
  await expect(page.getByText('Người thuê trước')).toBeVisible()
  await page.getByRole('button', { name: 'hoàn tác trả phòng' }).click()
  await expect(page.getByRole('link', { name: 'Trả phòng' })).toBeVisible()
})

test('filters the rooms', async ({ page }) => {
  await openSignedIn(page, '/phong')
  for (const code of ['1', '2', '3']) {
    const room = { code, rent: 2_500_000, electricity: 0, water: 0 }
    const { id } = await (await page.request.post('/api/rooms', { data: room })).json()
    if (code === '3') continue
    const lease = {
      roomId: id,
      name: `Người Thuê ${code}`,
      phone: '0900000111',
      address: 'em',
      occupants: 1,
      startedOn: '2026-01-01',
      endsOn: code === '1' ? '2026-12-31' : '2059-12-31',
      rent: 2_500_000,
      deposit: 0,
      readOn: '2026-01-01',
      electricity: 0,
      water: 0,
    }
    expect((await page.request.post('/api/leases', { data: lease })).status()).toBe(201)
  }
  await page.reload()
  await expect(page.getByRole('button', { name: 'Tất cả 3' })).toBeVisible()
  await page.getByRole('button', { name: 'Trống 1' }).click()
  await expect(page.getByRole('link', { name: 'Trống' })).toHaveCount(1)
  await page.getByRole('button', { name: 'Sắp hết hạn 1' }).click()
  await expect(page.getByRole('link', { name: '31/12' })).toBeVisible()
})
