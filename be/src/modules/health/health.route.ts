import { Controller, Get, Header } from '@nestjs/common'
import { Public } from '../auth/auth.decorators'
import { HealthController } from './health.controller'

@Controller('health')
@Public()
export class HealthRoute {
  constructor(private readonly controller: HealthController) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  check() {
    return this.controller.check()
  }
}
