import type { NestExpressApplication } from '@nestjs/platform-express'
import type { DataSource } from 'typeorm'
import { addMonths, dayAfter, lastDay, today } from '../src/dates'
import { LeasesService } from '../src/modules/leases/leases.service'
import { decryptIdNumber } from '../src/modules/tenants/id-number'
import { moveOut, setPrices } from './billing-support'
import { ID_NUMBER_KEY, PASSWORD, signedIn, startApp } from './support'

let app: NestExpressApplication
let db: DataSource
let stop: () => Promise<void>
let agent: Awaited<ReturnType<typeof signedIn>>

beforeAll(async () => {
  ;({ app, db, stop } = await startApp())
  agent = await signedIn(app, '0900000001')
})
afterAll(() => stop?.())

const ID_NUMBER = '079000123456'
let next = 100
const addRoom = async (): Promise<string> => {
  const room = { code: String(++next), rent: 2_500_000, electricity: 1250, water: 87 }
  return (await agent.post('/api/rooms').send(room).expect(201)).body.id
}
const values = (change = {}) => ({
  name: 'Nguyễn Văn Thử',
  phone: '0900 000 111',
  address: 'em',
  occupants: 2,
  startedOn: '2026-03-01',
  endsOn: '2027-02-28',
  rent: 2_400_000,
  deposit: 2_400_000,
  ...change,
})
const reading = { readOn: '2026-12-31', electricity: 1200, water: 80 }
const lease = (roomId: string, change = {}) => ({ roomId, ...values(), ...reading, ...change })
const add = async (roomId: string, change = {}): Promise<string> =>
  (await agent.post('/api/leases').send(lease(roomId, change)).expect(201)).body.id
const find = async (id: string) =>
  (await agent.get('/api/leases').expect(200)).body.find((item: { id: string }) => item.id === id)
const fields = async (request: ReturnType<typeof agent.post>) => (await request.expect(400)).body.fields

test('a room is let to somebody who already lives there, with the last reading they paid for', async () => {
  const roomId = await addRoom()
  const id = await add(roomId)
  expect(await find(id)).toEqual({
    id,
    roomId,
    name: 'Nguyễn Văn Thử',
    phone: '0900000111',
    address: 'em',
    idNumberLast4: null,
    occupants: 2,
    deposit: 2_400_000,
    startedOn: '2026-03-01',
    endsOn: '2027-02-28',
    rent: 2_400_000,
    nextRent: null,
    charges: [],
  })
  expect((await agent.get(`/api/rooms/${roomId}`)).body.reading).toEqual({ kind: 'move_in', ...reading })
})

test('two phones cannot let the same room', async () => {
  const roomId = await addRoom()
  const answers = await Promise.all([1, 2, 3].map(() => agent.post('/api/leases').send(lease(roomId))))
  expect(answers.map(({ status }) => status).sort()).toEqual([201, 409, 409])
  expect(answers.find(({ status }) => status === 409)?.body.code).toBe('room_occupied')
  // The refused ones leave nothing behind.
  const [{ count }] = await db.query(
    'SELECT count(*)::int FROM tenants WHERE NOT EXISTS (SELECT FROM leases WHERE tenant_id = tenants.id)',
  )
  expect(count).toBe(0)
})

test('names every wrong field', async () => {
  const roomId = await addRoom()
  const wrong = { name: '', phone: '123', address: 'ông', occupants: 0, startedOn: '2026-02-30', endsOn: '' }
  expect(await fields(agent.post('/api/leases').send(lease(roomId, wrong)))).toEqual({
    name: 'required',
    phone: 'phone',
    address: 'required',
    occupants: 'required',
    startedOn: 'required',
    endsOn: 'required',
  })
  const backwards = { endsOn: '2026-03-01' }
  expect(await fields(agent.post('/api/leases').send(lease(roomId, backwards)))).toEqual({
    endsOn: 'before_start',
  })
  expect(await fields(agent.post('/api/leases').send(lease(roomId, { startedOn: '0206-03-01' })))).toEqual({
    startedOn: 'date',
  })
})

test('an ID number needs consent, is stored encrypted, and is deleted with the consent', async () => {
  const roomId = await addRoom()
  const refused = lease(roomId, { idNumber: ID_NUMBER })
  expect(await fields(agent.post('/api/leases').send(refused))).toEqual({ idNumber: 'consent_required' })
  const short = lease(roomId, { idNumber: '1234', idNumberConsent: true })
  expect(await fields(agent.post('/api/leases').send(short))).toEqual({ idNumber: 'id_number' })

  const id = await add(roomId, { idNumber: '079 000 123 456', idNumberConsent: true })
  const row = async () =>
    (
      await db.query(
        `SELECT tenants.*, tenants::text AS text FROM tenants
           JOIN leases ON tenant_id = tenants.id WHERE leases.id = $1`,
        [id],
      )
    )[0]
  const stored = await row()
  expect(stored.text).not.toContain(ID_NUMBER)
  const key = Buffer.from(ID_NUMBER_KEY, 'base64')
  expect(decryptIdNumber(stored.id_number_encrypted, stored.id, key)).toBe(ID_NUMBER)
  // Neither another key nor another row opens it.
  expect(() => decryptIdNumber(stored.id_number_encrypted, stored.id, Buffer.alloc(32, 8))).toThrow()
  expect(() => decryptIdNumber(stored.id_number_encrypted, roomId, key)).toThrow()

  const list = (await agent.get('/api/leases')).text
  expect(list).toContain('"idNumberLast4":"3456"')
  expect(list).not.toContain(ID_NUMBER)
  expect(list.toLowerCase()).not.toContain('encrypted')

  await agent
    .put(`/api/leases/${id}`)
    .send(values({ idNumberConsent: true }))
    .expect(204)
  expect((await find(id)).idNumberLast4).toBe('3456')
  await agent.put(`/api/leases/${id}`).send(values()).expect(204)
  expect(await row()).toMatchObject({ id_number_encrypted: null, id_number_last4: null })
})

test('corrects what was typed, and the reading until the next one', async () => {
  const roomId = await addRoom()
  const id = await add(roomId)
  await agent
    .put(`/api/leases/${id}`)
    .send({
      ...values({ name: 'Trần Thị Mẫu', startedOn: '2026-04-01', rent: 2_450_000 }),
      reading: { ...reading, electricity: 1210 },
    })
    .expect(204)
  expect(await find(id)).toMatchObject({ name: 'Trần Thị Mẫu', startedOn: '2026-04-01', rent: 2_450_000 })
  expect((await agent.get(`/api/rooms/${roomId}`)).body.reading.electricity).toBe(1210)

  await db.query(
    `INSERT INTO meter_readings (property_id, room_id, kind, read_on, electricity, water)
     SELECT property_id, id, 'monthly', '2027-01-01', 1260, 88 FROM rooms WHERE id = $1`,
    [roomId],
  )
  const late = agent.put(`/api/leases/${id}`).send({ ...values({ name: 'Không lưu' }), reading })
  expect((await late.expect(409)).body.code).toBe('reading_in_use')
  expect((await find(id)).name).toBe('Trần Thị Mẫu')
})

test('a renewal starts the day after, keeps the old rent until then, and is not added twice', async () => {
  const id = await add(await addRoom(), { endsOn: '2059-06-30' })
  const renew = { endsOn: '2059-12-31', rent: 2_800_000 }
  const both = await Promise.all([1, 2].map(() => agent.post(`/api/leases/${id}/renew`).send(renew)))
  expect(both.map(({ status }) => status).sort()).toEqual([204, 400])
  expect(await find(id)).toMatchObject({
    endsOn: '2059-12-31',
    rent: 2_400_000,
    nextRent: { from: '2059-07-01', rent: 2_800_000 },
  })
  // A correction now belongs to the new term, and the first one stays.
  await agent
    .put(`/api/leases/${id}`)
    .send(values({ endsOn: '2059-11-30', rent: 2_900_000 }))
    .expect(204)
  const terms = await db.query(
    'SELECT starts_on::text, ends_on::text, rent FROM lease_terms WHERE lease_id = $1 ORDER BY 1',
    [id],
  )
  expect(terms).toEqual([
    { starts_on: '2026-03-01', ends_on: '2059-06-30', rent: 2_400_000 },
    { starts_on: '2059-07-01', ends_on: '2059-11-30', rent: 2_900_000 },
  ])
})

test('a tenant leaves, and the next one starts from the same meters', async () => {
  const roomId = await addRoom()
  await setPrices(agent, db)
  const id = await add(roomId, { readOn: lastDay(addMonths(today().slice(0, 7), -1)) })
  const numbers = { endedOn: today(), electricity: 1300, water: 90 }
  const end = (change = {}) => agent.post(`/api/move-outs/${id}/preview`).send({ ...numbers, ...change })
  expect(await fields(end({ endedOn: dayAfter(today()) }))).toEqual({ endedOn: 'in_future' })
  expect(await fields(end({ endedOn: '2026-02-01' }))).toEqual({ endedOn: 'before_start' })
  expect(await fields(end({ electricity: 1199 }))).toEqual({ electricity: 'below_last' })
  await moveOut(agent, id, numbers)
  await end().expect(404)
  expect(await find(id)).toBeUndefined()

  const readNow = { startedOn: today(), endsOn: '2059-01-01', readOn: today(), electricity: 1300, water: 90 }
  expect(await fields(agent.post('/api/leases').send(lease(roomId, readNow)).send({ water: 89 }))).toEqual({
    water: 'below_last',
  })
  expect(
    await fields(agent.post('/api/leases').send(lease(roomId, { ...readNow, startedOn: '2026-05-01' }))),
  ).toEqual({ startedOn: 'before_last_tenant' })
  await add(roomId, readNow)
  expect((await agent.get(`/api/rooms/${roomId}`)).body.reading).toMatchObject({ kind: 'move_in' })
})

test('another property cannot see, change or use any of it', async () => {
  const roomId = await addRoom()
  const id = await add(roomId)
  const stranger = await signedIn(app, '0900000002')
  expect((await stranger.get('/api/leases').expect(200)).body).toEqual([])
  await stranger
    .post('/api/leases')
    .send(lease(await addRoom()))
    .expect(404)
  await stranger.put(`/api/leases/${id}`).send(values()).expect(404)
  await stranger.post(`/api/leases/${id}/renew`).send({ endsOn: '2030-01-01', rent: 1 }).expect(404)
  await stranger
    .post(`/api/move-outs/${id}/preview`)
    .send({ endedOn: today(), electricity: 1300, water: 90 })
    .expect(404)
  // The database refuses it too, should the code ever be wrong.
  const wrong = db.query(
    `INSERT INTO leases (property_id, room_id, tenant_id, started_on, ended_on, deposit, occupants)
     SELECT (SELECT property_id FROM property_members JOIN users ON users.id = user_id WHERE phone = '0900000002'),
            room_id, tenant_id, started_on, started_on, deposit, occupants FROM leases WHERE id = $1`,
    [id],
  )
  await expect(wrong).rejects.toThrow('foreign key')
})

test('the audit log names no person', async () => {
  const text = JSON.stringify(await db.query('SELECT * FROM audit_log'))
  expect(text).toContain('lease.add')
  for (const secret of ['Nguyễn', '0900000111', '3456']) expect(text).not.toContain(secret)
})

test('the list for the police needs the password each time and leaves a record', async () => {
  const other = await signedIn(app, '0900000077')
  const create = async (code: string, change = {}) => {
    const room = { code, rent: 2_500_000, electricity: 1250, water: 87 }
    const roomId = (await other.post('/api/rooms').send(room).expect(201)).body.id
    await other.post('/api/leases').send(lease(roomId, change)).expect(201)
  }
  await create('10')
  await create('9', { idNumber: ID_NUMBER, idNumberConsent: true })
  const ask = (password: string) => other.post('/api/leases/residence').send({ password })
  expect((await ask('sai-mat-khau').expect(400)).body.fields).toEqual({ password: 'wrong_password' })
  const { body, headers } = await ask(PASSWORD).expect(200)
  expect(headers['cache-control']).toBe('no-store')
  const person = { name: 'Nguyễn Văn Thử', phone: '0900000111', occupants: 2 }
  const dates = { startedOn: '2026-03-01', endsOn: '2027-02-28' }
  expect(body).toEqual([
    { code: '9', idNumber: ID_NUMBER, ...person, ...dates },
    { code: '10', idNumber: null, ...person, ...dates },
  ])
  const count = async () =>
    (await db.query("SELECT count(*)::int FROM audit_log WHERE action = 'residence.export'"))[0].count
  expect(await count()).toBe(1)
  // Guessing stops, also with the right password.
  for (let attempt = 0; attempt < 5; attempt++) await ask('sai-mat-khau').expect(400)
  expect((await ask(PASSWORD).expect(429)).body.code).toBe('locked')
  expect(await count()).toBe(1)
})

test('the ID number of a tenant is deleted a year after they left, and nobody else loses theirs', async () => {
  const idNumber = { idNumber: ID_NUMBER, idNumberConsent: true }
  const [gone, recent, staying] = await Promise.all(
    [await addRoom(), await addRoom(), await addRoom()].map((roomId) =>
      add(roomId, { startedOn: '2020-01-01', ...idNumber }),
    ),
  )
  // A year ago to the day, and one day less.
  for (const [id, days] of [
    [gone, 0],
    [recent, 1],
  ])
    await db.query(
      `UPDATE leases SET ended_on = ($2::date - interval '12 months')::date + $3::integer WHERE id = $1`,
      [id, today(), days],
    )
  await app.get(LeasesService).forgetIdNumbers()
  const tenant = async (leaseId = '') =>
    (
      await db.query(
        `SELECT tenants.id, name, id_number_encrypted AS number, id_number_last4 AS last4
           FROM tenants JOIN leases ON tenant_id = tenants.id WHERE leases.id = $1`,
        [leaseId],
      )
    )[0]
  const forgotten = await tenant(gone)
  expect(forgotten).toMatchObject({ name: 'Nguyễn Văn Thử', number: null, last4: null })
  expect((await tenant(recent)).last4).toBe('3456')
  expect((await tenant(staying)).last4).toBe('3456')

  // Once is enough.
  await app.get(LeasesService).forgetIdNumbers()
  const log = `SELECT user_id, subject_id FROM audit_log WHERE action = 'tenant.forget_id_number'`
  expect(await db.query(log)).toEqual([{ user_id: null, subject_id: forgotten.id }])
})
