import { jest } from '@jest/globals'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { DataSource } from 'typeorm'
import { AppModule } from '../src/app.module'
import { readEnv } from '../src/config/env'
import { databaseOptions } from '../src/database/options'
import { AI_CLIENT, type AiClient } from '../src/modules/ai/ai.client'
import { AiService } from '../src/modules/ai/ai.service'
import { setup } from '../src/setup'
import { testDatabase } from './support'

const write = jest.fn<AiClient['write']>()
const reminder = {
  purpose: 'reminder',
  instructions: 'Write a reminder.',
  facts: { room: 'Phòng 203', amount: '3.450.000đ' },
  template: 'Phòng 203 còn 3.450.000đ.',
}
const answer = (text: string) => ({ text, model: 'test-model', inputTokens: 10, outputTokens: 5 })

let database: Awaited<ReturnType<typeof testDatabase>>
let app: NestExpressApplication
let db: DataSource

beforeAll(async () => {
  database = await testDatabase()
  const migrations = await new DataSource(databaseOptions(database.url)).initialize()
  await migrations.runMigrations()
  await migrations.destroy()
  const env = readEnv({ DATABASE_URL: database.url, LOG_LEVEL: 'silent' })
  const module = await Test.createTestingModule({ imports: [AppModule.with(env)] })
    .overrideProvider(AI_CLIENT)
    .useValue({ write })
    .compile()
  app = module.createNestApplication<NestExpressApplication>()
  setup(app, env)
  await app.init()
  db = app.get(DataSource)
})

afterAll(async () => {
  await app?.close()
  await database?.drop()
})

describe('ai', () => {
  const lastRun = async () =>
    (
      await db.query(
        'SELECT status, reason, model, input_tokens FROM ai_runs ORDER BY created_at DESC LIMIT 1',
      )
    )[0]

  test('uses the text of the AI when its numbers match', async () => {
    write.mockResolvedValueOnce(answer('Phòng 203 ơi, còn 3.450.000đ nhé.'))
    expect(await app.get(AiService).write(reminder)).toEqual({
      text: 'Phòng 203 ơi, còn 3.450.000đ nhé.',
      source: 'ai',
    })
    expect(await lastRun()).toEqual({ status: 'ai', reason: null, model: 'test-model', input_tokens: 10 })
  })

  test('uses the template when the AI changes an amount', async () => {
    write.mockResolvedValueOnce(answer('Phòng 203 còn 3.540.000đ.'))
    expect(await app.get(AiService).write(reminder)).toEqual({ text: reminder.template, source: 'template' })
    expect(await lastRun()).toMatchObject({ status: 'template', reason: 'unknown_number' })
  })

  test('uses the template when the AI fails', async () => {
    write.mockRejectedValueOnce(new Error('timeout'))
    expect(await app.get(AiService).write(reminder)).toEqual({ text: reminder.template, source: 'template' })
    expect(await lastRun()).toMatchObject({ status: 'template', reason: 'error', model: null })
  })
})

// Last, because it closes the connection to the database.
describe('health', () => {
  test('reports the database', async () => {
    const response = await request(app.getHttpServer()).get('/api/health').expect(200)
    expect(response.body).toEqual({ version: 'dev', ai: 'off', database: 'up' })
    expect(response.headers['cache-control']).toBe('no-store')
  })

  test('answers 503 when the database is gone', async () => {
    await db.destroy()
    const response = await request(app.getHttpServer()).get('/api/health').expect(503)
    expect(response.body.database).toBe('down')
    await db.initialize()
  })
})
