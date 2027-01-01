import { expect, test } from '@playwright/test'
import { createAccount, openSignedIn, PASSWORD, signIn } from './support'

test('replaces the temporary password, and stays signed in', async ({ page }) => {
  const { phone, password } = createAccount('Mẹ')
  await page.goto('/')
  await signIn(page, phone, password)
  await expect(page.getByRole('heading', { name: 'Đặt mật khẩu mới' })).toBeVisible()
  await page.getByLabel('Mật khẩu mới, ít nhất 8 ký tự').fill(PASSWORD)
  await page.getByLabel('Nhập lại').fill('khac-nhau')
  await page.getByRole('button', { name: 'Lưu và vào web' }).click()
  await expect(page.getByText('Hai lần nhập chưa giống nhau')).toBeVisible()
  await page.getByLabel('Nhập lại').fill(PASSWORD)
  await page.getByRole('button', { name: 'Lưu và vào web' }).click()
  await expect(page.getByRole('navigation', { name: 'Menu chính' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('navigation', { name: 'Menu chính' })).toBeVisible()

  await page.goto('/cai-dat')
  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
  await expect(page.getByText('Lâu rồi chưa dùng')).toBeHidden()
})

test('signing in opens the page that was asked for', async ({ page, context }) => {
  const { phone } = await openSignedIn(page, '/cai-dat')
  await context.clearCookies()
  await page.goto('/khong-co')
  await signIn(page, phone, PASSWORD)
  await expect(page.getByRole('heading', { name: 'Không có trang này' })).toBeVisible()
  expect(new URL(page.url()).pathname).toBe('/khong-co')
})

test('fits the screen, also with large text', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Đăng nhập' })).toBeVisible()
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
})
