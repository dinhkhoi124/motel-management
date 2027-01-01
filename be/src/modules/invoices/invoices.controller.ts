import { Injectable } from '@nestjs/common'
import type { CurrentUser } from '../auth/current-user'
import type { AdjustBody } from './invoices.schema'
import { InvoicesService } from './invoices.service'

@Injectable()
export class InvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  list(user: CurrentUser, month: string) {
    return this.invoices.list(user.propertyId, month)
  }

  get(user: CurrentUser, id: string) {
    return this.invoices.get(user.propertyId, id)
  }

  async adjust(user: CurrentUser, id: string, body: AdjustBody) {
    return { id: await this.invoices.adjust(user, id, body) }
  }

  async void(user: CurrentUser, id: string): Promise<void> {
    await this.invoices.void(user, id)
  }
}
