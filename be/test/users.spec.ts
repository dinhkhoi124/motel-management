import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import type { DataSource } from 'typeorm'
import { PASSWORD, signedIn, startApp } from './support'

let app: NestExpressApplication
let db: DataSource
let stop: () => Promise<void>
let support: Awaited<ReturnType<typeof signedIn>>

beforeAll(async () => {
  ;({ app, db, stop } = await startApp())
  support = await signedIn(app, '0900000001')
})
afterAll(() => stop?.())

const signIn = async (phone: string, password: string) => {
  const agent = request.agent(app.getHttpServer())
  const { status } = await agent.post('/api/auth/sign-in').send({ phone, password })
  return { agent, status }
}
const idOf = async (phone: string) => (await db.query('SELECT id FROM users WHERE phone = $1', [phone]))[0].id
/** Adds an owner who has chosen a password. */
const addOwner = async (phone: string) => {
  const { body } = await support.post('/api/users').send({ name: 'Mẹ', phone, role: 'owner' }).expect(201)
  const { agent } = await signIn(phone, body.temporaryPassword)
  await agent.post('/api/auth/password').send({ password: PASSWORD }).expect(204)
  return agent
}

test('adds a person, who signs in with the temporary password', async () => {
  const response = await support
    .post('/api/users')
    .send({ name: ' Ba ', phone: '0900000010', role: 'owner' })
    .expect(201)
  const { agent, status } = await signIn('0900000010', response.body.temporaryPassword)
  expect(status).toBe(204)
  expect((await agent.get('/api/auth/me')).body).toMatchObject({
    name: 'Ba',
    role: 'owner',
    mustChangePassword: true,
  })
  const list = (await support.get('/api/users').expect(200)).body
  expect(list).toEqual([
    expect.objectContaining({
      phone: '0900000001',
      role: 'support',
      isMe: true,
      hasTemporaryPassword: false,
    }),
    expect.objectContaining({ phone: '0900000010', role: 'owner', isMe: false, hasTemporaryPassword: true }),
  ])
  expect(list[1].devices).toHaveLength(1)
  expect(JSON.stringify(list)).not.toContain('argon2id')

  const again = { name: 'Ba', phone: '0900000010', role: 'owner' }
  expect((await support.post('/api/users').send(again).expect(409)).body.code).toBe('phone_taken')
  expect(
    (await support.post('/api/users').send({ name: ' ', phone: '1', role: 'admin' }).expect(400)).body.fields,
  ).toEqual({ name: 'required', phone: 'phone', role: 'required' })
})

test('owners cannot manage accounts', async () => {
  const owner = await addOwner('0900000020')
  const id = await idOf('0900000001')
  for (const call of [
    owner.get('/api/users'),
    owner.post('/api/users').send({ name: 'X', phone: '0900000021', role: 'support' }),
    owner.post(`/api/users/${id}/reset-password`),
    owner.post(`/api/users/${id}/sign-out`),
  ])
    expect((await call.expect(403)).body.code).toBe('support_only')
})

test('resetting a password ends the sessions and the old password', async () => {
  const owner = await addOwner('0900000030')
  const id = await idOf('0900000030')
  const { body } = await support.post(`/api/users/${id}/reset-password`).expect(201)
  await owner.get('/api/auth/me').expect(401)
  expect((await signIn('0900000030', PASSWORD)).status).toBe(401)
  const { agent } = await signIn('0900000030', body.temporaryPassword)
  expect((await agent.get('/api/auth/me')).body.mustChangePassword).toBe(true)

  const me = await idOf('0900000001')
  expect((await support.post(`/api/users/${me}/reset-password`).expect(409)).body.code).toBe('own_account')
})

test('a lost phone is signed out at once, and the password still works', async () => {
  const owner = await addOwner('0900000040')
  const id = await idOf('0900000040')
  await support.post(`/api/users/${id}/sign-out`).expect(204)
  await owner.get('/api/auth/me').expect(401)
  expect((await signIn('0900000040', PASSWORD)).status).toBe(204)
  const log = await db.query('SELECT action FROM audit_log WHERE subject_id = $1 ORDER BY created_at', [id])
  expect(log).toEqual([{ action: 'user.add' }, { action: 'user.sign_out' }])
})

test('another property cannot see or change these people', async () => {
  const stranger = await signedIn(app, '0900000050')
  const id = await idOf('0900000001')
  expect((await stranger.get('/api/users').expect(200)).body).toHaveLength(1)
  await stranger.post(`/api/users/${id}/reset-password`).expect(404)
  await stranger.post(`/api/users/${id}/sign-out`).expect(404)
  await stranger.post('/api/users/not-an-id/sign-out').expect(404)
  await support.get('/api/auth/me').expect(200)
})

test('a locked account is signed out and cannot sign in until it is opened again', async () => {
  const owner = await addOwner('0900000060')
  const id = await idOf('0900000060')
  const isDisabled = async () =>
    (await support.get('/api/users')).body.find((user: { id: string }) => user.id === id).isDisabled
  expect((await owner.post(`/api/users/${id}/disable`).expect(403)).body.code).toBe('support_only')
  await support.post(`/api/users/${id}/disable`).expect(204)
  await owner.get('/api/auth/me').expect(401)
  expect((await signIn('0900000060', PASSWORD)).status).toBe(401)
  expect(await isDisabled()).toBe(true)
  await support.post(`/api/users/${id}/enable`).expect(204)
  expect((await signIn('0900000060', PASSWORD)).status).toBe(204)
  expect(await isDisabled()).toBe(false)

  const me = await idOf('0900000001')
  expect((await support.post(`/api/users/${me}/disable`).expect(409)).body.code).toBe('own_account')
  const stranger = await signedIn(app, '0900000061')
  await stranger.post(`/api/users/${id}/disable`).expect(404)
})
