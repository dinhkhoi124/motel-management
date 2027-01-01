import { DataSource } from 'typeorm'
import { databaseOptions } from '../src/database/options'
import { testDatabase } from './support'

let database: Awaited<ReturnType<typeof testDatabase>>
let db: DataSource

beforeAll(async () => {
  database = await testDatabase()
  db = await new DataSource(databaseOptions(database.url)).initialize()
})

afterAll(async () => {
  await db?.destroy()
  await database?.drop()
})

const tables = async (): Promise<string[]> =>
  (await db.query(`SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY 1`)).map(
    (row: { tablename: string }) => row.tablename,
  )

test('every migration runs, can be undone and runs again', async () => {
  const done = await db.runMigrations()
  const after = await tables()
  expect(after).toContain('ai_runs')
  for (const _ of done) await db.undoLastMigration()
  expect(await tables()).toEqual(['migrations'])
  await db.runMigrations()
  expect(await tables()).toEqual(after)
})

test('the entities match the tables', async () => {
  const { upQueries } = await db.driver.createSchemaBuilder().log()
  expect(upQueries.map((query) => query.query)).toEqual([])
})
