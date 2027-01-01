import { expect, test } from '@playwright/test'
import { makeBills } from './billing-support'
import { openSignedIn } from './support'

// Without a key, the texts come from the templates. Answers of the AI are tested in be/test/drafts.spec.ts.
test('a reminder, a listing and a summary to read and copy', async ({ page, context }) => {
  await openSignedIn(page, '/he-thong')
  const [bill] = await makeBills(page, 1)
  await page.request.post(`/api/invoices/${bill?.id}/sent`)
  await page.goto(`/hoa-don/${bill?.id}`)
  await page.getByRole('button', { name: 'Soạn tin nhắc' }).click()
  const dialog = page.getByRole('dialog')
  const message = dialog.getByLabel('Tin nhắn')
  await expect(message).toHaveValue(/phòng 101 còn 2\.986\.000đ.*\/h\/\S+ /)
  const first = await message.inputValue()
  await dialog.getByRole('button', { name: 'Viết lại' }).click()
  await expect(message).toHaveValue(/2\.986\.000đ/)
  expect(await message.inputValue()).not.toBe(first)
  await context.route('https://zalo.me/**', (route) => route.fulfill({ body: 'Zalo' }))
  const zalo = context.waitForEvent('page')
  await dialog.getByRole('link', { name: 'Chép tin, mở Zalo' }).click()
  expect((await zalo).url()).toBe('https://zalo.me/0900000111')
  await (await zalo).close()

  await page.goto('/tong-quan')
  await page.getByRole('button', { name: 'Viết tóm tắt' }).click()
  await expect(page.getByText(/đã thu 0đ trên 2\.986\.000đ phải thu/)).toBeVisible()

  const room = { code: '301', rent: 2_700_000, electricity: 0, water: 0 }
  const { id } = await (await page.request.post('/api/rooms', { data: room })).json()
  await page.goto(`/phong/${id}`)
  await page.getByRole('button', { name: 'Soạn bài đăng' }).click()
  const details = dialog.getByLabel(/Phòng có gì/)
  await details.fill('Gọi 0900000111')
  await dialog.getByRole('button', { name: 'Soạn bài' }).click()
  await expect(dialog.getByText('Bỏ số điện thoại ở đây')).toBeVisible()
  await details.fill('Có gác')
  await dialog.getByRole('button', { name: 'Soạn bài' }).click()
  await expect(dialog.getByLabel('Nội dung')).toHaveValue(
    'Còn trống phòng 301, giá 2.700.000đ/tháng. Có gác.',
  )
})
