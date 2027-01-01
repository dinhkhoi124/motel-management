import type { DataSourceOptions } from 'typeorm'
import { AiRun } from './entities/ai-run.entity'

export function databaseOptions(url: string): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities: [AiRun],
    migrations: [`${__dirname}/migrations/*{.ts,.js}`],
    // Tables change through migrations only, and the app never runs them itself.
    synchronize: false,
    migrationsRun: false,
    migrationsTransactionMode: 'each',
    // gen_random_uuid() is built into Postgres.
    uuidExtension: 'pgcrypto',
    installExtensions: false,
    extra: { connectionTimeoutMillis: 5000, statement_timeout: 15000 },
  }
}
