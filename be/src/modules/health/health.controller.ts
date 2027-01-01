import { Injectable } from '@nestjs/common'
import { HealthService } from './health.service'

@Injectable()
export class HealthController {
  constructor(private readonly health: HealthService) {}

  check() {
    return this.health.check()
  }
}
