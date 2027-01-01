import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'
import { readEnv } from './config/env'
import { AiService } from './modules/ai/ai.service'

// Writes one text with made-up data: npm run ai:check
async function run() {
  const app = await NestFactory.createApplicationContext(AppModule.with(readEnv()), {
    logger: ['error', 'warn'],
  })
  const result = await app.get(AiService).write({
    purpose: 'check',
    version: 1,
    instructions: 'Write a short, polite reminder to pay the rent.',
    facts: { room: '101', amount: '2.500.000đ', due: '05/01/2027' },
    template: 'Phòng 101 còn 2.500.000đ, hạn đóng 05/01/2027.',
  })
  console.log(`${result.source}: ${result.text}`)
  await app.close()
}

void run()
