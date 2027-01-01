import { Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common'
import { BankService } from './bank.service'

const MINUTE = 60_000

/** Compares with the bank a minute after every start and then every six hours. */
@Injectable()
export class BankSchedule implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(BankSchedule.name)
  private timers: NodeJS.Timeout[] = []

  constructor(private readonly bank: BankService) {}

  onApplicationBootstrap(): void {
    this.timers = [setTimeout(this.check, MINUTE), setInterval(this.check, 360 * MINUTE)]
  }

  onApplicationShutdown(): void {
    for (const timer of this.timers) clearTimeout(timer)
  }

  private readonly check = () => {
    this.bank.check().catch((error) => this.logger.error(error))
  }
}
