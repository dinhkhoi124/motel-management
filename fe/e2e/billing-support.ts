import { expect, type Page } from '@playwright/test'
import { billingMonth } from '../src/billing/billing'
import { addMonths, today } from '../src/format'

export const MONTH = billingMonth()
/** The newest month that the overview shows. */
export const THIS_MONTH = today().slice(0, 7)

/** Rooms with a tenant whose next bill is the one of the month. */
export async function letRooms(page: Page, count: number, month = MONTH) {
  const ids = await Promise.all(
    Array.from({ length: count }, async (_, index) => {
      const room = { code: String(101 + index), rent: 2_500_000, electricity: 1000, water: 50 }
      const { id: roomId } = await (await page.request.post('/api/rooms', { data: room })).json()
      const lease = {
        ...{ roomId, name: `Nguyễn Văn Thử ${index + 1}`, phone: '0900000111', address: 'em', occupants: 1 },
        ...{ startedOn: '2025-03-01', endsOn: '2030-02-28', rent: 2_500_000, deposit: 0 },
        ...{ readOn: `${addMonths(month, -2)}-28`, electricity: 1000, water: 50 },
      }
      const answer = await page.request.post('/api/leases', { data: lease })
      expect(answer.status()).toBe(201)
      return (await answer.json()).id as string
    }),
  )
  const prices = {
    month: addMonths(month, -1),
    electricity: 3500,
    water: 15_000,
    trash: 30_000,
    internet: 50_000,
  }
  expect((await page.request.put('/api/prices', { data: prices })).status()).toBe(204)
  return ids
}

/** Bills of 2.986.000đ that were not sent yet. */
export async function makeBills(page: Page, count: number, month = MONTH) {
  const bills = (await letRooms(page, count, month)).map((leaseId) => ({ leaseId, total: 2_986_000 }))
  const reading = { electricity: 1086, water: 57, electricityReplaced: false, waterReplaced: false }
  for (const { leaseId } of bills)
    await page.request.put(`/api/billing/${month}/readings/${leaseId}`, {
      data: { ...reading, electricityUsed: null, waterUsed: null, revision: 0 },
    })
  const made = await page.request.post(`/api/billing/${month}/invoices`, { data: { bills } })
  expect(made.status()).toBe(201)
  return (await page.request.get('/api/invoices/unpaid')).json() as Promise<{ id: string; room: string }[]>
}
