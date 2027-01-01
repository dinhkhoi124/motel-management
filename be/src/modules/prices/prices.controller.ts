import { Injectable } from '@nestjs/common'
import type { CurrentUser } from '../auth/current-user'
import type { PricesBody } from './prices.schema'
import { PricesService } from './prices.service'

@Injectable()
export class PricesController {
  constructor(private readonly prices: PricesService) {}

  list(user: CurrentUser) {
    return this.prices.list(user.propertyId)
  }

  async save(user: CurrentUser, { month, ...values }: PricesBody): Promise<void> {
    await this.prices.save(user, month, values)
  }
}
