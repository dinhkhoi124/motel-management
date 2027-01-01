import { expect, test } from '@playwright/test'
import { openSignedIn } from './support'

test('sets the first prices, then raises one from next month', async ({ page }) => {
  await openSignedIn(page, '/cai-dat')
  await page.getByRole('link', { name: 'Giá điện, nước, phí' }).click()
  await page.getByLabel('Điện').fill('3500')
  await page.getByLabel('Nước').fill('15000')
  await page.getByLabel('Rác').fill('30000')
  await page.getByRole('button', { name: 'Lưu giá' }).click()
  await expect(page.getByText('Nhập giá, không thu thì nhập 0')).toHaveCount(1)
  await page.getByLabel('Wifi').fill('0')
  await page.getByRole('button', { name: 'Lưu giá' }).click()
  await expect(page.getByText('Đã lưu giá')).toBeVisible()
  await expect(page.getByText('3.500đ')).toBeVisible()

  await page.getByLabel('Áp dụng từ').selectOption({ index: 2 })
  await expect(page.getByLabel('Điện')).toHaveValue('3.500')
  await page.getByLabel('Điện').fill('3800')
  await page.getByRole('button', { name: 'Lưu giá' }).click()
  await expect(page.getByText('Đã lưu giá')).toBeVisible()
  await expect(page.getByText('3.800đ')).toBeVisible()
  await expect(page.getByText('3.500đ')).toBeVisible()
})
