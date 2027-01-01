import { expect, type Page, test } from '@playwright/test'
import { billingMonth } from '../src/billing/billing'
import { addMonths } from '../src/format'
import { openSignedIn } from './support'

const MONTH = billingMonth()

/** Rooms with a tenant who paid until the end of the month before. */
async function letRooms(page: Page, count: number) {
  const ids = await Promise.all(
    Array.from({ length: count }, async (_, index) => {
      const room = { code: String(101 + index), rent: 2_500_000, electricity: 1000, water: 50 }
      const { id: roomId } = await (await page.request.post('/api/rooms', { data: room })).json()
      const lease = {
        ...{ roomId, name: `Nguyễn Văn Thử ${index + 1}`, phone: '0900000111', address: 'em', occupants: 1 },
        ...{ startedOn: '2025-03-01', endsOn: '2030-02-28', rent: 2_500_000, deposit: 0 },
        ...{ readOn: `${addMonths(MONTH, -1)}-28`, electricity: 1000, water: 50 },
      }
      const answer = await page.request.post('/api/leases', { data: lease })
      expect(answer.status()).toBe(201)
      return (await answer.json()).id as string
    }),
  )
  const prices = { month: MONTH, electricity: 3500, water: 15_000, trash: 30_000, internet: 50_000 }
  expect((await page.request.put('/api/prices', { data: prices })).status()).toBe(204)
  return ids
}

test('from the meters to the bills, then a discount and a wrong number', async ({ page }) => {
  await openSignedIn(page, '/he-thong')
  await letRooms(page, 2)
  await page.goto('/')
  await expect(page.getByText('Còn 2 phòng')).toBeVisible()
  await page.getByRole('link', { name: 'Bắt đầu' }).click()

  await expect(page.getByText('Phòng 101')).toBeVisible()
  const electricity = page.getByLabel('Điện', { exact: true })
  const water = page.getByLabel('Nước', { exact: true })
  await electricity.fill('12')
  await expect(page.getByText('Nhỏ hơn số cũ 1.000')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Phòng tiếp' })).toBeDisabled()
  await electricity.fill('1086')
  await water.fill('57')
  await expect(page.getByText('2.986.000đ')).toBeVisible()
  await page.getByRole('button', { name: 'Phòng tiếp' }).click()

  await expect(page.getByText('Phòng 102')).toBeVisible()
  await expect(electricity).toHaveValue('')
  await expect(electricity).toBeFocused()
  await electricity.fill('1600')
  await water.fill('51')
  await expect(page.getByText('Điện nhiều bất thường')).toBeVisible()
  await page.getByRole('button', { name: 'Kiểm tra' }).click()

  // The unusual room comes first.
  await expect(page.getByRole('listitem').first()).toContainText('Phòng 102')
  await page.getByRole('button', { name: 'Tạo 2 hóa đơn' }).click()
  await expect(page.getByRole('heading', { name: 'Hóa đơn' })).toBeVisible()
  await page.getByRole('link', { name: 'Phòng 101' }).click()
  await expect(page.getByText('1.000 → 1.086, 86 kWh × 3.500đ')).toBeVisible()

  const dialog = page.getByRole('dialog')
  await page.getByRole('button', { name: 'Giảm, thu thêm' }).click()
  await dialog.getByLabel('Lý do').fill('Cúp nước')
  await dialog.getByLabel('Số tiền').fill('100000')
  await dialog.getByRole('button', { name: 'Hủy hóa đơn cũ' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText('2.886.000đ').first()).toBeVisible()
  await expect(page.getByText('Cúp nước')).toBeVisible()

  await page.getByRole('button', { name: 'Hủy, nhập lại số' }).click()
  await dialog.getByRole('button', { name: 'Hủy hóa đơn' }).click()
  await expect(electricity).toHaveValue('1.086')
  await page.goto('/')
  await expect(page.getByText('1 phòng, 2.986.000đ')).toBeVisible()
})

test('22 rooms typed without a network all reach the server', async ({ page, context }) => {
  await openSignedIn(page, '/he-thong')
  await letRooms(page, 22)
  await page.goto(`/chot-so/${MONTH}`)
  await page.getByRole('button', { name: 'Cả danh sách' }).click()
  await context.setOffline(true)
  for (let n = 1; n <= 22; n++) {
    await page.getByLabel(`Điện phòng ${100 + n}`).fill(String(1000 + n))
    await page.getByLabel(`Nước phòng ${100 + n}`).fill('55')
  }
  await expect(page.getByText('Mất mạng')).toBeVisible()
  await context.setOffline(false)
  await page.reload()
  await expect
    .poll(async () => {
      const { rows } = await (await page.request.get(`/api/billing/${MONTH}`)).json()
      return rows.filter(({ bill }: { bill: object | null }) => bill).length
    })
    .toBe(22)
  await page.getByRole('button', { name: 'Cả danh sách' }).click()
  await expect(page.getByLabel('Điện phòng 122')).toHaveValue('1.022')
})

test('asks which number is right when two phones differ', async ({ page }) => {
  await openSignedIn(page, '/he-thong')
  const [leaseId] = await letRooms(page, 1)
  await page.goto(`/chot-so/${MONTH}`)
  await expect(page.getByText('Phòng 101')).toBeVisible()
  const other = { electricity: 1090, water: 55, electricityReplaced: false, waterReplaced: false }
  await page.request.put(`/api/billing/${MONTH}/readings/${leaseId}`, {
    data: { ...other, electricityUsed: null, waterUsed: null, revision: 0 },
  })
  await page.getByLabel('Điện', { exact: true }).fill('1086')
  await page.getByRole('dialog').getByRole('button', { name: 'Máy khác' }).click()
  await expect(page.getByLabel('Điện', { exact: true })).toHaveValue('1.090')
  await expect(page.getByRole('dialog')).toBeHidden()
})
