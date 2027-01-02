import { expect, test } from '@playwright/test'
import { openSignedIn, PASSWORD, signIn } from './support'

test('adds an owner, then signs their lost phone out', async ({ page, browser }) => {
  await openSignedIn(page, '/cai-dat')
  await page.getByRole('link', { name: 'Người dùng' }).click()
  await page.getByRole('button', { name: 'Thêm người' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Thêm', exact: true }).click()
  await expect(dialog.getByText('Nhập tên gọi')).toBeVisible()

  const phone = `08${String(Date.now()).slice(-8)}`
  await dialog.getByLabel('Tên gọi').fill('Mẹ')
  await dialog.getByLabel('Số điện thoại').fill(phone)
  await dialog.getByRole('button', { name: 'Thêm', exact: true }).click()
  await expect(dialog.getByRole('heading', { name: 'Mật khẩu tạm của Mẹ' })).toBeVisible()
  const password = (await dialog.getByText(/^[a-z3-9]{5}-[a-z3-9]{5}$/).textContent()) ?? ''
  await dialog.getByRole('button', { name: 'Đã đọc xong' }).click()

  const other = await (await browser.newContext()).newPage()
  await other.goto('/')
  await signIn(other, phone, password)
  await other.getByLabel('Mật khẩu mới, ít nhất 8 ký tự').fill(PASSWORD)
  await other.getByLabel('Nhập lại').fill(PASSWORD)
  await other.getByRole('button', { name: 'Lưu và vào web' }).click()
  await expect(other.getByRole('navigation', { name: 'Menu chính' })).toBeVisible()
  await other.goto('/cai-dat/nguoi-dung')
  await expect(other.getByRole('heading', { name: 'Tài khoản này không xem được phần này' })).toBeVisible()

  await page.getByRole('button', { name: 'Mất điện thoại' }).click()
  await dialog.getByRole('button', { name: 'Đăng xuất' }).click()
  await expect(dialog).toBeHidden()
  await other.reload()
  await expect(other.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()

  await page.getByRole('button', { name: 'Khóa tài khoản' }).click()
  await dialog.getByRole('button', { name: 'Khóa', exact: true }).click()
  await expect(page.getByText('Đã khóa, không đăng nhập được')).toBeVisible()
  await signIn(other, phone, PASSWORD)
  await expect(other.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
  await page.getByRole('button', { name: 'Mở lại' }).click()
  await dialog.getByRole('button', { name: 'Mở lại' }).click()
  await expect(page.getByRole('button', { name: 'Khóa tài khoản' })).toBeVisible()
})
