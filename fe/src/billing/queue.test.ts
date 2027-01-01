import { QueryClient } from '@tanstack/react-query'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Row } from './billing'

const MONTH = '2027-01'
const row = (reading: Row['reading'] = null) => ({ leaseId: 'a', from: {}, reading }) as unknown as Row
const numbers = (electricity: number, revision: number) => ({
  electricity,
  water: null,
  electricityReplaced: false,
  waterReplaced: false,
  electricityUsed: null,
  waterUsed: null,
  revision,
})
const answer = (status: number, body: object) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const stored = () => JSON.parse(localStorage.getItem('readings') ?? '{}')

/** The module as after a reload of the page. */
async function reloaded() {
  vi.resetModules()
  return import('./queue')
}

const queries = new QueryClient()
beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  return () => vi.useRealTimers()
})

test('sends a moment after the last key, and only the last number', async () => {
  const fetch = vi.fn(async () => answer(200, row(numbers(120, 1))))
  vi.stubGlobal('fetch', fetch)
  const queue = await reloaded()
  for (const electricity of [1, 12, 120]) queue.edit(queries, MONTH, row(), { electricity })
  expect(stored()[`${MONTH}/a`].values.electricity).toBe(120)
  await vi.advanceTimersByTimeAsync(700)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch.mock.calls[0]).toMatchObject([
    `/api/billing/${MONTH}/readings/a`,
    { body: JSON.stringify(numbers(120, 0)) },
  ])
  expect(stored()).toEqual({})
})

test('keeps the numbers without a network, also after a reload, and sends them later', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Promise.reject(new TypeError('offline'))),
  )
  const before = await reloaded()
  before.edit(queries, MONTH, row(), { electricity: 120 })
  await vi.advanceTimersByTimeAsync(700)
  const after = await reloaded()
  expect(after.waitingCount()).toBe(1)
  const fetch = vi.fn(async () => answer(200, row(numbers(120, 1))))
  vi.stubGlobal('fetch', fetch)
  await after.flush(queries)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(after.waitingCount()).toBe(0)
})

test('other numbers on the server wait for a choice', async () => {
  const fetch = vi.fn(async () => answer(409, { code: 'reading_changed', current: numbers(99, 3) }))
  vi.stubGlobal('fetch', fetch)
  const queue = await reloaded()
  queue.edit(queries, MONTH, row(), { electricity: 120 })
  await vi.advanceTimersByTimeAsync(700)
  const item = stored()[`${MONTH}/a`]
  expect(item.other.electricity).toBe(99)
  fetch.mockImplementation(async () => answer(200, row(numbers(120, 4))))
  queue.keepMine(queries, item)
  await vi.advanceTimersByTimeAsync(0)
  expect(fetch.mock.lastCall).toMatchObject([expect.any(String), { body: JSON.stringify(numbers(120, 3)) }])
  expect(stored()).toEqual({})
})

test('a lost answer to its own number is not a conflict', async () => {
  const bodies: number[] = []
  const answers = [
    () => Promise.reject(new TypeError('lost')),
    async () => answer(409, { code: 'reading_changed', current: numbers(12, 1) }),
    async () => answer(200, row(numbers(120, 2))),
  ]
  vi.stubGlobal('fetch', (_: string, { body }: { body: string }) => {
    bodies.push(JSON.parse(body).revision)
    return answers[bodies.length - 1]?.()
  })
  const queue = await reloaded()
  queue.edit(queries, MONTH, row(), { electricity: 12 })
  await vi.advanceTimersByTimeAsync(700)
  queue.edit(queries, MONTH, row(), { electricity: 120 })
  await vi.advanceTimersByTimeAsync(700)
  expect(bodies).toEqual([0, 0, 1])
  expect(stored()).toEqual({})
})

test('forgets a number that nobody needs any more', async () => {
  vi.stubGlobal('fetch', async () => answer(409, { code: 'already_billed' }))
  const queue = await reloaded()
  queue.edit(queries, MONTH, row(), { electricity: 120 })
  await vi.advanceTimersByTimeAsync(700)
  expect(stored()).toEqual({})
})
