import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { AppModule } from './app.module'
import { readEnv } from './config/env'
import { setup } from './setup'

async function start() {
  const env = readEnv()
  const app = await NestFactory.create<NestExpressApplication>(AppModule.with(env), { bufferLogs: true })
  setup(app, env)
  await app.listen(env.PORT)
}

void start()
