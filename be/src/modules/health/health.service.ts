import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common'
import { ENV, type Env } from '../../config/env'
import { HealthRepository } from './health.repository'

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name)

  constructor(
    private readonly repository: HealthRepository,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async check() {
    const info = { version: this.env.APP_VERSION, ai: this.env.OPENAI_API_KEY ? 'on' : 'off' }
    try {
      await this.repository.ping()
    } catch (error) {
      this.logger.error(error)
      throw new ServiceUnavailableException({ ...info, database: 'down' })
    }
    return { ...info, database: 'up' }
  }
}
