import { Injectable } from '@nestjs/common'
import type { CurrentUser } from '../auth/current-user'
import type { CreateBody, ReadingBody } from './billing.schema'
import { BillingService } from './billing.service'

@Injectable()
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  month(user: CurrentUser, month: string) {
    return this.billing.month(user.propertyId, month)
  }

  saveReading(user: CurrentUser, month: string, leaseId: string, body: ReadingBody) {
    return this.billing.saveReading(user, month, leaseId, body)
  }

  async createInvoices(user: CurrentUser, month: string, { bills }: CreateBody) {
    return { created: await this.billing.createInvoices(user, month, bills) }
  }
}
