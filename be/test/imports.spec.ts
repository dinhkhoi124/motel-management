import type { NestExpressApplication } from '@nestjs/platform-express'
import type { DataSource } from 'typeorm'
import { signedIn, startApp } from './support'

let app: NestExpressApplication
let db: DataSource
let stop: () => Promise<void>

beforeAll(async () => {
  ;({ app, db, stop } = await startApp())
})
afterAll(() => stop?.())

const lease = (change = {}) => ({
  name: 'Nguyễn Văn Thử',
  phone: '0900000111',
  address: 'em',
  occupants: 1,
  startedOn: '2026-03-01',
  endsOn: '2027-02-28',
  deposit: 2_000_000,
  readOn: '2026-12-31',
  ...change,
})
const row = (code: string, change = {}) => ({ code, rent: 2_500_000, electricity: 10, water: 5, ...change })
const counts = async () =>
  (
    await db.query(`SELECT (SELECT count(*)::int FROM rooms) AS rooms, (SELECT count(*)::int FROM leases) AS leases,
                           (SELECT count(*)::int FROM tenants) AS tenants`)
  )[0]

test('saves rooms with and without tenants, and uses a room that is already there and empty', async () => {
  const agent = await signedIn(app, '0900000001')
  await agent.post('/api/rooms').send(row('101')).expect(201)
  await agent
    .post('/api/imports')
    .send({ rows: [row('101', { lease: lease() }), row('102', { lease: lease() }), row('103')] })
    .expect(204)
  const rooms = (await agent.get('/api/rooms')).body
  const leases = (await agent.get('/api/leases')).body
  expect(rooms.map(({ code }: { code: string }) => code)).toEqual(['101', '102', '103'])
  expect(leases).toHaveLength(2)
  expect(leases[0]).toMatchObject({ rent: 2_500_000, endsOn: '2027-02-28' })
  expect((await agent.get(`/api/rooms/${rooms[1].id}`)).body.reading).toEqual({
    kind: 'move_in',
    readOn: '2026-12-31',
    electricity: 10,
    water: 5,
  })
})

test('one wrong row saves nothing, and is named', async () => {
  const agent = await signedIn(app, '0900000002')
  await agent.post('/api/rooms').send(row('1')).expect(201)
  const before = await counts()
  const send = async (rows: object[]) =>
    (await agent.post('/api/imports').send({ rows }).expect(400)).body.fields

  expect(await send([row('2'), row('3', { rent: null, lease: lease({ phone: '' }) })])).toEqual({
    'rows.1.rent': 'required',
    'rows.1.lease.phone': 'required',
  })
  expect(await send([row('2'), row(' 2 '), row('1')])).toEqual({
    'rows.1.code': 'room_repeated',
    'rows.2.code': 'room_taken',
  })
  // Found only while saving, after the first row.
  expect(
    await send([row('2', { lease: lease() }), row('3', { lease: lease({ idNumber: '079000123456' }) })]),
  ).toEqual({ 'rows.1.idNumber': 'consent_required' })
  expect(await send([])).toEqual({ rows: 'required' })
  expect(await counts()).toEqual(before)

  await agent
    .post('/api/imports')
    .send({ rows: [row('1', { lease: lease() })] })
    .expect(204)
  expect(await send([row('1', { lease: lease() })])).toEqual({ 'rows.0.code': 'room_occupied' })
})

test('another property gets rooms of its own', async () => {
  const agent = await signedIn(app, '0900000003')
  await agent
    .post('/api/imports')
    .send({ rows: [row('101', { lease: lease() })] })
    .expect(204)
  expect((await agent.get('/api/rooms')).body).toHaveLength(1)
})
