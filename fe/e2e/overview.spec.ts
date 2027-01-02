import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { addMonths, today } from '../src/format'
import { makeBills, THIS_MONTH } from './billing-support'
import { openSignedIn } from './support'

test('income, an expense and the overview agree', async ({ page }) => {
  await openSignedIn(page, '/he-thong')
  const [first, second] = await makeBills(page, 3, THIS_MONTH)
  for (const [bill, amount] of [
    [first, 2_986_000],
    [second, 1_000_000],
  ] as const) {
    const data = { paymentId: randomUUID(), amount }
    expect((await page.request.post(`/api/invoices/${bill?.id}/cash`, { data })).status()).toBe(204)
  }
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible()
  await expect(page.getByText('3.986.000đ').first()).toBeVisible()
  await expect(page.getByText('3/3')).toBeVisible()

  await page.getByRole('navigation').getByRole('link', { name: 'Thu chi' }).click()
  const dialog = page.getByRole('dialog')
  const add = page.getByRole('button', { name: 'Thêm khoản chi' })
  await add.click()
  await dialog.getByLabel('Loại').selectOption('Điện lực')
  await dialog.getByRole('button', { name: 'Thêm', exact: true }).click()
  await expect(dialog.getByText('Nhập số tiền')).toBeVisible()
  await dialog.getByLabel('Số tiền').fill('700000')
  await dialog.getByLabel('Số kWh').fill('250')
  await dialog.getByRole('button', { name: 'Thêm', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText(/Đang thu 3.500đ mỗi kWh, hóa đơn điện lực trung bình 2.800đ/)).toBeVisible()
  await expect(page.getByText('3.286.000đ')).toBeVisible()
  await add.click()
  await dialog.getByLabel('Số tiền').fill('150000')
  await dialog.getByLabel('Ghi chú').fill('Thay vòi')
  await dialog.getByRole('button', { name: 'Thêm', exact: true }).click()
  await page.getByRole('button', { name: /Sửa chữa/ }).click()
  await dialog.getByRole('button', { name: 'Gạch bỏ' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('3.286.000đ')).toBeVisible()

  await page.getByRole('link', { name: 'Tổng quan' }).first().click()
  await expect(page.getByText('3.286.000đ').first()).toBeVisible()
  await page.getByRole('button', { name: /^Đóng một phần/ }).click()
  await page.getByRole('link', { name: 'Xem danh sách' }).click()
  await expect(page).toHaveURL(`/thu-tien?xem=due&thang=${THIS_MONTH}`)
})

test('moves through months, quarters, a year and days', async ({ page }) => {
  await openSignedIn(page, '/he-thong')
  await makeBills(page, 1, THIS_MONTH)
  await page.goto('/tong-quan')
  const title = (text: string) => expect(page.getByRole('heading', { name: text, exact: true })).toBeVisible()
  const name = (month: string) => `Tháng ${Number(month.slice(5))}/${month.slice(0, 4)}`
  await title(name(THIS_MONTH))
  await page.getByRole('button', { name: 'Kỳ trước' }).click()
  await title(name(addMonths(THIS_MONTH, -1)))
  await expect(page.getByText('Chưa có hóa đơn', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Năm' }).click()
  await title(`Năm ${addMonths(THIS_MONTH, -1).slice(0, 4)}`)
  await page.getByRole('button', { name: 'Quý', exact: true }).click()
  await expect(page.getByRole('heading', { name: /^Quý 1\// })).toBeVisible()
  await page.getByRole('button', { name: 'Tự chọn' }).click()
  await expect(page.getByLabel('Đến ngày')).toHaveValue(today())
  await page.getByLabel('Từ ngày').fill('2026-01-01')
  await expect(page).toHaveURL(/ky=2026-01-01_/)
})
