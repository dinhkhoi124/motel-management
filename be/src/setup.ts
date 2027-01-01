import type { NestExpressApplication } from '@nestjs/platform-express'
import helmet from 'helmet'
import { Logger } from 'nestjs-pino'
import type { Env } from './config/env'

/** Shared by the server and the tests. */
export function setup(app: NestExpressApplication, env: Env): void {
  app.useLogger(app.get(Logger))
  app.set('trust proxy', env.TRUSTED_PROXIES)
  app.use(helmet())
  app.setGlobalPrefix('api')
  app.enableShutdownHooks()
}
