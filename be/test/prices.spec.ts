import type { NestExpressApplication } from '@nestjs/platform-express'
import type { DataSource } from 'typeorm'
import { addMonths, today } from '../src/dates'
import { signedIn, startApp } from './support'

let app: NestExpressApplication
let db: DataSource
let stop: () => Promise<void>

beforeAll(async () => {
  ;({ app, db, stop } = await startApp())
})
afterAll(() => stop?.())

const now = today().slice(0, 7)
const last = addMonths(now, -1)
const next = addMonths(now, 1)
const prices = { electricity: 3500, water: 15_000, trash: 30_000, internet: 0 }

test('months are counted across years', () => {
  expect(addMonths('2027-01', -1)).toBe('2026-12')
  expect(addMonths('2026-12', 1)).toBe('2027-01')
  expect(addMonths('2026-03', 12)).toBe('2027-03')
})

test('new prices start in their month, and earlier months keep theirs', async () => {
  const agent = await signedIn(app, '0900000001')
  const get = async () => (await agent.get('/api/prices').expect(200)).body
  expect(await get()).toEqual({ months: [last, now, next], lists: [] })

  await agent
    .put('/api/prices')
    .send({ month: last, ...prices })
    .expect(204)
  await agent
    .put('/api/prices')
    .send({ month: next, ...prices, electricity: 3800 })
    .expect(204)
  // The same month again corrects it.
  await agent
    .put('/api/prices')
    .send({ month: next, ...prices, electricity: 3700 })
    .expect(204)
  expect(await get()).toEqual({
    months: [last, now, next],
    lists: [
      { month: next, ...prices, electricity: 3700 },
      { month: last, ...prices },
    ],
  })
  const stranger = await signedIn(app, '0900000002')
  expect((await stranger.get('/api/prices').expect(200)).body.lists).toEqual([])
})

test('a month that is over cannot change, and every wrong field is named', async () => {
  const agent = await signedIn(app, '0900000003')
  await db.query(
    `INSERT INTO price_lists (property_id, starts_on, electricity, water, trash, internet)
     SELECT property_id, $1, 1, 1, 1, 1 FROM property_members JOIN users ON users.id = user_id
      WHERE phone = '0900000003'`,
    [`${addMonths(now, -3)}-01`],
  )
  const save = async (body: object) => (await agent.put('/api/prices').send(body).expect(400)).body.fields
  expect(await save({ month: last, ...prices })).toEqual({ month: 'month_closed' })
  expect(await save({ month: addMonths(now, 2), ...prices })).toEqual({ month: 'month_closed' })
  expect(await save({ month: now, electricity: 3500.5, water: -1 })).toEqual({
    electricity: 'required',
    water: 'required',
    trash: 'required',
    internet: 'required',
  })
})
