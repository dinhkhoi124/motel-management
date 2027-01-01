import { RequestMethod } from '@nestjs/common'
import type { NestExpressApplication } from '@nestjs/platform-express'
import request from 'supertest'
import type { DataSource } from 'typeorm'
import { AppModule } from '../src/app.module'
import { readEnv } from '../src/config/env'
import { UsersService } from '../src/modules/users/users.service'
import { ID_NUMBER_KEY, PASSWORD, signedIn, startApp } from './support'

let app: NestExpressApplication
let db: DataSource
let stop: () => Promise<void>

beforeAll(async () => {
  ;({ app, db, stop } = await startApp())
})
afterAll(() => stop?.())

const http = () => request(app.getHttpServer())
const signIn = (phone: string, password: string, address = '203.0.113.1') =>
  http().post('/api/auth/sign-in').set('X-Forwarded-For', address).send({ phone, password })

test('every route except sign-in and health needs a session', async () => {
  const routes =
    AppModule.with(readEnv({ DATABASE_URL: 'postgresql://unused', ID_NUMBER_KEY })).controllers ?? []
  const open: string[] = []
  for (const route of routes) {
    for (const name of Object.getOwnPropertyNames(route.prototype)) {
      const handler = route.prototype[name]
      const method = Reflect.getMetadata('method', handler)
      if (method === undefined) continue
      const path =
        `/api/${Reflect.getMetadata('path', route)}/${Reflect.getMetadata('path', handler)}`.replace(
          /\/+$/,
          '',
        )
      const verb = RequestMethod[method]?.toLowerCase() as 'get'
      const response = await http()[verb](path.replace(/:\w+/g, '00000000-0000-0000-0000-000000000000'))
      if (response.status !== 401) open.push(`${verb} ${path}`)
    }
  }
  expect(open).toEqual(['post /api/auth/sign-in', 'get /api/health', 'get /api/h/:token'])
})

test('a temporary password only opens the page to replace it', async () => {
  const temporary = await app.get(UsersService).createProperty('Nhà A', 'Người A', '0900000001')
  const agent = request.agent(app.getHttpServer())
  const response = await agent
    .post('/api/auth/sign-in')
    .send({ phone: '+84 900 000 001', password: temporary })
    .expect(204)
  expect(response.headers['set-cookie']?.[0]).toMatch(/^session=[\w-]{43}; .*HttpOnly; SameSite=Lax$/)
  expect((await agent.get('/api/auth/me').expect(200)).body).toEqual({
    name: 'Người A',
    role: 'support',
    propertyName: 'Nhà A',
    mustChangePassword: true,
  })

  const change = (password: string) => agent.post('/api/auth/password').send({ password })
  expect((await change('ngan').expect(400)).body).toEqual({
    code: 'invalid',
    fields: { password: 'too_short' },
  })
  expect((await change(temporary).expect(400)).body.code).toBe('password_unchanged')
  await change(PASSWORD).expect(204)
  expect((await agent.get('/api/auth/me').expect(200)).body.mustChangePassword).toBe(false)
  expect((await change('mot-mat-khau-khac').expect(409)).body.code).toBe('password_already_set')
  await signIn('0900000001', temporary).expect(401)
  await signIn('0900000001', PASSWORD).expect(204)
})

test('replacing the password signs the other devices out', async () => {
  const password = await app.get(UsersService).createProperty('Nhà B', 'Người B', '0900000002')
  const [first, second] = [request.agent(app.getHttpServer()), request.agent(app.getHttpServer())]
  for (const agent of [first, second])
    await agent.post('/api/auth/sign-in').send({ phone: '0900000002', password }).expect(204)
  await first.post('/api/auth/password').send({ password: PASSWORD }).expect(204)
  await first.get('/api/auth/me').expect(200)
  await second.get('/api/auth/me').expect(401)
})

test('five wrong passwords lock that phone number on that network only', async () => {
  await signedIn(app, '0900000003')
  for (const attemptsLeft of [4, 3, 2, 1])
    expect((await signIn('0900000003', 'sai-roi').expect(401)).body).toEqual({
      code: 'wrong_credentials',
      attemptsLeft,
    })
  expect((await signIn('0900000003', 'sai-roi').expect(429)).body).toEqual({
    code: 'locked',
    retryAfterSeconds: 900,
  })
  await signIn('0900000003', PASSWORD).expect(429)
  await signIn('0900000003', PASSWORD, '203.0.113.2').expect(204)

  await db.query("UPDATE login_attempts SET expires_at = now() - interval '1 second'")
  await signIn('0900000003', PASSWORD).expect(204)
})

test('attempts sent at the same moment do not get past the limit', async () => {
  await signedIn(app, '0900000004')
  const answers = await Promise.all(
    Array.from({ length: 12 }, () => signIn('0900000004', 'sai-roi', '203.0.113.4')),
  )
  expect(answers.filter((answer) => answer.status === 401)).toHaveLength(4)
})

test('one network cannot try many phone numbers', async () => {
  const answers = await Promise.all(
    Array.from({ length: 32 }, (_, i) => signIn(`09100000${10 + i}`, 'sai-roi', '203.0.113.5')),
  )
  expect(answers.filter((answer) => answer.status === 429)).toHaveLength(2)
})

test('says which fields are missing, without counting an attempt', async () => {
  const [{ count: before }] = await db.query('SELECT count(*)::int FROM login_attempts')
  const answer = await signIn(' ', '', '203.0.113.9').expect(400)
  expect(answer.body).toEqual({ code: 'invalid', fields: { phone: 'required', password: 'required' } })
  const [{ count }] = await db.query('SELECT count(*)::int FROM login_attempts')
  expect(count).toBe(before)
})

test('an unknown phone number is answered like a wrong password', async () => {
  expect((await signIn('0900000099', 'sai-roi', '203.0.113.6').expect(401)).body).toEqual({
    code: 'wrong_credentials',
    attemptsLeft: 4,
  })
})

test('a session ends by signing out, after 90 idle days, and when the account is closed', async () => {
  const agent = await signedIn(app, '0900000005')
  const mine = "user_id = (SELECT id FROM users WHERE phone = '0900000005')"
  await agent.post('/api/auth/sign-out').expect(204)
  await agent.get('/api/auth/me').expect(401)

  await agent.post('/api/auth/sign-in').send({ phone: '0900000005', password: PASSWORD }).expect(204)
  await db.query(`UPDATE sessions SET last_used_at = now() - interval '89 days' WHERE ${mine}`)
  const renewed = await agent.get('/api/auth/me').expect(200)
  expect(renewed.headers['set-cookie']).toHaveLength(1)
  expect((await agent.get('/api/auth/me').expect(200)).headers['set-cookie']).toBeUndefined()
  await db.query(`UPDATE sessions SET last_used_at = now() - interval '91 days' WHERE ${mine}`)
  await agent.get('/api/auth/me').expect(401)

  await agent.post('/api/auth/sign-in').send({ phone: '0900000005', password: PASSWORD }).expect(204)
  await db.query("UPDATE users SET disabled_at = now() WHERE phone = '0900000005'")
  await agent.get('/api/auth/me').expect(401)
  await signIn('0900000005', PASSWORD, '203.0.113.7').expect(401)
})

test('a request from another site is refused', async () => {
  const agent = await signedIn(app, '0900000006')
  const signOut = (origin: string) =>
    agent.post('/api/auth/sign-out').set('Host', 'tro.example').set('Origin', origin)
  expect((await signOut('https://other.example').expect(403)).body.code).toBe('other_site')
  await signOut('null').expect(403)
  await signOut('https://tro.example').expect(204)
})

test('the database holds no token and no password', async () => {
  const temporary = await app.get(UsersService).createProperty('Nhà C', 'Người C', '0900000007')
  const response = await signIn('0900000007', temporary, '203.0.113.8').expect(204)
  const token = /session=([^;]+)/.exec(response.headers['set-cookie']?.[0] ?? '')?.[1]
  const everything = JSON.stringify([
    await db.query('SELECT * FROM users'),
    await db.query('SELECT * FROM sessions'),
    await db.query('SELECT * FROM login_attempts'),
  ])
  expect(token).toHaveLength(43)
  expect(everything).not.toContain(token)
  expect(everything).not.toContain(temporary)
})
