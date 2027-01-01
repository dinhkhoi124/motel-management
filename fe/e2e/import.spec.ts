import { expect, test } from '@playwright/test'
import { openSignedIn } from './support'

// The sample files hold invented people.
const sample = (name: string) => `e2e/samples/${name}`

test('takes rooms and tenants from an Excel file, and asks for what is missing', async ({ page }) => {
  await openSignedIn(page, '/phong')
  await page.getByRole('link', { name: 'Nhập từ file' }).click()
  await page.getByLabel('Chọn file').setInputFiles(sample('rooms.xlsx'))

  const row = (code: string) => page.getByRole('button', { name: `Phòng ${code}` })
  await expect(row('101')).toContainText('Nguyễn Văn Thử')
  await expect(row('101')).toContainText('Thiếu ngày đọc số')
  await expect(row('103')).toContainText('phòng trống')
  await expect(row('104')).toContainText('Thiếu điện thoại, ngày vào, hợp đồng đến, ngày đọc số')

  // One day for all meters.
  await page.locator('input[name=value]').fill('2026-12-31')
  await page.getByRole('button', { name: 'Điền cho 3 phòng' }).click()
  await expect(row('101')).toContainText('Đủ thông tin')
  await page.getByRole('button', { name: 'Lưu 4 phòng' }).click()
  await expect(page.getByText('Còn 1 phòng thiếu thông tin')).toBeVisible()

  await row('104').click()
  await expect(page.getByText('điện thoại “không nhớ”, ngày vào “đầu năm”')).toBeVisible()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Điện thoại').fill('0900000555')
  await dialog.getByLabel('Ngày vào').fill('2026-01-01')
  await dialog.getByLabel('Hợp đồng đến').fill('2027-12-31')
  await dialog.getByRole('button', { name: 'Xong' }).click()
  await expect(row('104')).toContainText('Đủ thông tin')

  await page.getByLabel('đồng ý cho lưu CCCD').check()
  await page.getByRole('button', { name: 'Lưu 4 phòng' }).click()
  await expect(page).toHaveURL('/phong')
  await page.getByRole('link', { name: '101' }).click()
  await expect(page.getByText('0900 000 111')).toBeVisible()
  await expect(page.getByText('3456')).toBeVisible()
  await expect(page.getByText('2.500.000đ')).toBeVisible()

  // The same file once more changes nothing.
  await page.goto('/phong/nhap-file')
  await page.getByLabel('Chọn file').setInputFiles(sample('rooms.xlsx'))
  await expect(row('101')).toBeVisible()
  await row('104').click()
  await page.getByRole('button', { name: 'Bỏ qua phòng này' }).click()
  await page.locator('input[name=value]').fill('2026-12-31')
  await page.getByRole('button', { name: 'Điền cho 2 phòng' }).click()
  await page.getByRole('button', { name: 'Lưu 3 phòng' }).click()
  await expect(page.getByText('Chưa lưu phòng nào')).toBeVisible()
  await expect(row('103')).toContainText('Phòng này đã có trong danh sách')
})

test('reads a table from Word and from PDF, and says when a PDF is a scan', async ({ page }) => {
  await openSignedIn(page, '/phong/nhap-file')
  const file = page.getByLabel('Chọn file')
  await file.setInputFiles(sample('scan.pdf'))
  await expect(page.getByText('PDF này là ảnh chụp')).toBeVisible()

  await file.setInputFiles(sample('rooms.docx'))
  await expect(page.getByRole('button', { name: 'Phòng 201, Phạm Thị Giả' })).toBeVisible()
  await page.getByRole('button', { name: 'Phòng 202' }).click()
  await expect(page.getByRole('dialog').getByLabel('Giá thuê')).toHaveValue('2.700.000')
  await page.getByRole('button', { name: 'Đóng' }).click()

  await file.setInputFiles(sample('rooms.pdf'))
  await page.getByRole('button', { name: 'Phòng 301, Hoàng Nguyễn Thị Minh Ví Dụ' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('Điện thoại')).toHaveValue('0900000444')
  await expect(dialog.getByLabel('Giá thuê')).toHaveValue('2.800.000')
  await expect(dialog.getByLabel('Số điện')).toHaveValue('1.310')
  await expect(dialog.getByLabel('Số nước')).toHaveValue('92')
  await expect(dialog.getByLabel('Ngày vào')).toHaveValue('2026-05-01')
  await page.getByRole('button', { name: 'Đóng' }).click()
  await expect(page.getByRole('button', { name: 'Phòng 302' })).toContainText('phòng trống')
})
