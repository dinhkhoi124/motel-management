import { type DynamicModule, Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { LoggerModule } from 'nestjs-pino'
import { ENV, type Env } from './config/env'
import { databaseOptions } from './database/options'
import { AI_CLIENT } from './modules/ai/ai.client'
import { AiRepository } from './modules/ai/ai.repository'
import { AiService } from './modules/ai/ai.service'
import { OpenAiClient } from './modules/ai/openai.client'
import { HealthController } from './modules/health/health.controller'
import { HealthRepository } from './modules/health/health.repository'
import { HealthRoute } from './modules/health/health.route'
import { HealthService } from './modules/health/health.service'

@Module({})
// biome-ignore lint/complexity/noStaticOnlyClass: a Nest module needs a class
export class AppModule {
  static with(env: Env): DynamicModule {
    return {
      module: AppModule,
      imports: [
        TypeOrmModule.forRoot(databaseOptions(env.DATABASE_URL)),
        LoggerModule.forRoot({
          pinoHttp: {
            level: env.LOG_LEVEL,
            redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'],
            autoLogging: { ignore: (req) => req.url === '/api/health' },
          },
        }),
      ],
      // Nest calls the classes with HTTP decorators controllers. Here they are the routes.
      controllers: [HealthRoute],
      providers: [
        { provide: ENV, useValue: env },
        {
          provide: AI_CLIENT,
          useFactory: () =>
            env.OPENAI_API_KEY && env.OPENAI_MODEL
              ? new OpenAiClient(env.OPENAI_API_KEY, env.OPENAI_MODEL, env.AI_TIMEOUT_SECONDS)
              : null,
        },
        AiRepository,
        AiService,
        HealthController,
        HealthRepository,
        HealthService,
      ],
    }
  }
}
