import { expect, test } from '@playwright/test'
import { openSignedIn } from './support'

test('adds the first room, then corrects it', async ({ page }) => {
  await openSignedIn(page, '/phong')
  await expect(page.getByRole('heading', { name: 'Chưa có phòng nào' })).toBeVisible()
  await page.getByRole('button', { name: 'Thêm phòng' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Số phòng').fill('101')
  await dialog.getByLabel('Giá thuê').fill('2500000')
  await expect(dialog.getByLabel('Giá thuê')).toHaveValue('2.500.000')
  await dialog.getByLabel('Số điện').fill('1250')
  await dialog.getByRole('button', { name: 'Thêm phòng' }).click()
  // Nothing that was typed is lost.
  await expect(dialog.getByText('Nhập số nước trên đồng hồ')).toBeVisible()
  await expect(dialog.getByLabel('Số phòng')).toHaveValue('101')
  await dialog.getByLabel('Số nước').fill('87')
  await dialog.getByRole('button', { name: 'Thêm phòng' }).click()

  await page.getByRole('link', { name: '101' }).click()
  await expect(page.getByRole('heading', { name: 'Phòng 101' })).toBeVisible()
  await page.getByRole('button', { name: 'Sửa' }).click()
  await dialog.getByLabel('Giá thuê').fill('2700000')
  await dialog.getByRole('button', { name: 'Lưu' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('2.700.000đ')).toBeVisible()
  await expect(page.getByText('1.250')).toBeVisible()

  await page.getByRole('button', { name: 'Thêm nhầm, xóa phòng này' }).click()
  await dialog.getByRole('button', { name: 'Xóa phòng' }).click()
  await expect(page.getByRole('heading', { name: 'Chưa có phòng nào' })).toBeVisible()
})
