import { Controller, Get, Header } from '@nestjs/common'
import { HealthController } from './health.controller'

@Controller('health')
export class HealthRoute {
  constructor(private readonly controller: HealthController) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  check() {
    return this.controller.check()
  }
}
