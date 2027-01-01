import { randomUUID } from 'node:crypto'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { Test, type TestingModuleBuilder } from '@nestjs/testing'
import { Client } from 'pg'
import request from 'supertest'
import { DataSource } from 'typeorm'
import { AppModule } from '../src/app.module'
import { readEnv } from '../src/config/env'
import { databaseOptions } from '../src/database/options'
import { UsersService } from '../src/modules/users/users.service'
import { setup } from '../src/setup'

const server = process.env.DATABASE_URL ?? 'postgresql://motel:motel@127.0.0.1:5437/motel'

export const ID_NUMBER_KEY = Buffer.alloc(32, 7).toString('base64')

export const SEPAY_WEBHOOK_SECRET = 'made-up-secret-for-the-tests'

/** An empty database of its own for one test file, so files can run side by side. */
export async function testDatabase(): Promise<{ url: string; drop: () => Promise<void> }> {
  const name = `test_${randomUUID().replaceAll('-', '')}`
  const run = async (sql: string) => {
    const client = new Client({ connectionString: server })
    await client.connect()
    try {
      await client.query(sql)
    } finally {
      await client.end()
    }
  }
  await run(`CREATE DATABASE ${name}`)
  const url = new URL(server)
  url.pathname = name
  return { url: url.toString(), drop: () => run(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`) }
}

/** The whole API on a database of its own, with every migration applied. */
export async function startApp(change: (builder: TestingModuleBuilder) => TestingModuleBuilder = (b) => b) {
  const database = await testDatabase()
  const migrations = await new DataSource(databaseOptions(database.url)).initialize()
  await migrations.runMigrations()
  await migrations.destroy()
  const env = readEnv({
    DATABASE_URL: database.url,
    ID_NUMBER_KEY,
    LOG_LEVEL: 'silent',
    TRUSTED_PROXIES: '1',
    SEPAY_WEBHOOK_SECRET,
  })
  const module = await change(Test.createTestingModule({ imports: [AppModule.with(env)] })).compile()
  const app = module.createNestApplication<NestExpressApplication>({ rawBody: true })
  setup(app, env)
  await app.init()
  const stop = async () => {
    await app.close()
    await database.drop()
  }
  return { app, db: app.get(DataSource), stop }
}

export const PASSWORD = 'mat-khau-thu'

/** A property with a signed-in support person. */
export async function signedIn(app: NestExpressApplication, phone: string) {
  const temporary = await app.get(UsersService).createProperty('Nhà thử', 'Người hỗ trợ', phone)
  const agent = request.agent(app.getHttpServer())
  await agent.post('/api/auth/sign-in').send({ phone, password: temporary }).expect(204)
  await agent.post('/api/auth/password').send({ password: PASSWORD }).expect(204)
  return agent
}
