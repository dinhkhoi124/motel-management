import type { NestExpressApplication } from '@nestjs/platform-express'
import type { DataSource } from 'typeorm'
import { today } from '../src/dates'
import { signedIn, startApp } from './support'

let app: NestExpressApplication
let db: DataSource
let stop: () => Promise<void>
let agent: Awaited<ReturnType<typeof signedIn>>

beforeAll(async () => {
  ;({ app, db, stop } = await startApp())
  agent = await signedIn(app, '0900000001')
})
afterAll(() => stop?.())

const room = (code: string) => ({ code, rent: 2_500_000, electricity: 1250, water: 87 })
const add = async (code: string) => (await agent.post('/api/rooms').send(room(code)).expect(201)).body.id

test('the day is the one in Vietnam', () => {
  expect(today(new Date('2026-12-31T17:00:00Z'))).toBe('2027-01-01')
  expect(today(new Date('2026-12-31T16:59:59Z'))).toBe('2026-12-31')
})

test('adds rooms and lists them in the order people expect', async () => {
  for (const code of ['10', ' a2 ', '2', 'A10']) await add(code)
  const list = (await agent.get('/api/rooms').expect(200)).body
  expect(list.map(({ code }: { code: string }) => code)).toEqual(['2', '10', 'A2', 'A10'])
  expect((await agent.get(`/api/rooms/${list[0].id}`).expect(200)).body).toEqual({
    id: list[0].id,
    code: '2',
    rent: 2_500_000,
    reading: { readOn: today(), electricity: 1250, water: 87, kind: 'initial' },
  })
})

test('refuses a second room with the same number, however it is written', async () => {
  await add('B1')
  expect((await agent.post('/api/rooms').send(room('b 1')).expect(409)).body.code).toBe('room_taken')
  const id = await add('B2')
  expect((await agent.put(`/api/rooms/${id}`).send(room('B1')).expect(409)).body.code).toBe('room_taken')
})

test('names every wrong field', async () => {
  const { body } = await agent
    .post('/api/rooms')
    .send({ code: '', rent: 2_500_000_000, electricity: 12.5, water: -1 })
    .expect(400)
  expect(body.fields).toEqual({
    code: 'required',
    rent: 'too_large',
    electricity: 'required',
    water: 'required',
  })
})

test('corrects a room and its first meter values', async () => {
  const id = await add('C1')
  await agent
    .put(`/api/rooms/${id}`)
    .send({ code: 'C9', rent: 3_000_000, electricity: 1300, water: 90 })
    .expect(204)
  expect((await agent.get(`/api/rooms/${id}`)).body).toMatchObject({
    code: 'C9',
    rent: 3_000_000,
    reading: { electricity: 1300, water: 90 },
  })
  const [{ count }] = await db.query('SELECT count(*)::int FROM meter_readings WHERE room_id = $1', [id])
  expect(count).toBe(1)
})

test('the first meter values are fixed once another reading follows, and nothing is half saved', async () => {
  const id = await add('D1')
  await db.query(
    `INSERT INTO meter_readings (property_id, room_id, kind, read_on, electricity, water)
     SELECT property_id, id, 'move_in', $2, 1260, 88 FROM rooms WHERE id = $1`,
    [id, today()],
  )
  const answer = await agent.put(`/api/rooms/${id}`).send(room('D2')).expect(409)
  expect(answer.body.code).toBe('reading_in_use')
  expect((await agent.get(`/api/rooms/${id}`)).body.code).toBe('D1')
  await agent.put(`/api/rooms/${id}`).send({ code: 'D2', rent: 1 }).expect(204)
})

test('another property cannot see or change a room, and can use the same number', async () => {
  const id = await add('E1')
  const stranger = await signedIn(app, '0900000002')
  expect((await stranger.get('/api/rooms').expect(200)).body).toEqual([])
  await stranger.get(`/api/rooms/${id}`).expect(404)
  await stranger.put(`/api/rooms/${id}`).send(room('E1')).expect(404)
  await stranger.post('/api/rooms').send(room('E1')).expect(201)
})

test('a room that was added by mistake is deleted, and one that was let stays', async () => {
  const wrong = await add('X1')
  const used = await add('X2')
  const person = { name: 'Nguyễn Văn Thử', phone: '0900000111', address: 'em', occupants: 1 }
  const dates = { startedOn: today(), endsOn: '2059-12-31', readOn: today() }
  const lease = { roomId: used, ...person, ...dates, rent: 1, deposit: 0, electricity: 1250, water: 87 }
  await agent.post('/api/leases').send(lease).expect(201)
  const stranger = await signedIn(app, '0900000077')
  await stranger.delete(`/api/rooms/${wrong}`).expect(404)
  await agent.delete(`/api/rooms/${wrong}`).expect(204)
  await agent.get(`/api/rooms/${wrong}`).expect(404)
  await agent.delete(`/api/rooms/${wrong}`).expect(404)
  // The number is free again.
  await add('X1')
  expect((await agent.delete(`/api/rooms/${used}`).expect(409)).body.code).toBe('room_used')
  // Nothing of it is gone.
  expect((await agent.get(`/api/rooms/${used}`).expect(200)).body.reading).toMatchObject({
    electricity: 1250,
  })
})
