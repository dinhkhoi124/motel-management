import { Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common'
import { LeasesService } from './leases.service'

const MINUTE = 60_000

/** Deletes old ID numbers a minute after every start and then once a day. */
@Injectable()
export class LeasesSchedule implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(LeasesSchedule.name)
  private timers: NodeJS.Timeout[] = []

  constructor(private readonly leases: LeasesService) {}

  onApplicationBootstrap(): void {
    this.timers = [setTimeout(this.clean, MINUTE), setInterval(this.clean, 24 * 60 * MINUTE)]
  }

  onApplicationShutdown(): void {
    for (const timer of this.timers) clearTimeout(timer)
  }

  private readonly clean = () => {
    this.leases.forgetIdNumbers().catch((error) => this.logger.error(error))
  }
}
