import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { strFromU8, unzipSync } from 'fflate'
import { letRooms } from './billing-support'
import { openSignedIn, PASSWORD } from './support'

test('the file for the police is downloaded after the password', async ({ page }) => {
  await openSignedIn(page, '/he-thong')
  await letRooms(page, 2)
  await page.goto('/cai-dat')
  await page.getByRole('link', { name: 'Danh sách tạm trú' }).click()
  await expect(page.getByText('Thiếu CCCD')).toHaveCount(2)
  await page.getByRole('button', { name: 'Tải file Excel' }).click()
  const dialog = page.getByRole('dialog')
  const password = dialog.getByLabel('Mật khẩu', { exact: true })
  await password.fill('sai-mat-khau')
  await dialog.getByRole('button', { name: 'Tải file' }).click()
  await expect(dialog.getByText('Mật khẩu không đúng')).toBeVisible()
  await password.fill(PASSWORD)
  const download = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'Tải file' }).click()
  const files = unzipSync(readFileSync(await (await download).path()))
  const sheet = strFromU8(files['xl/worksheets/sheet1.xml'] ?? new Uint8Array())
  expect(sheet).toContain('Nguyễn Văn Thử 2')
  await expect(page.getByText('Nộp xong thì xóa file')).toBeVisible()
})
