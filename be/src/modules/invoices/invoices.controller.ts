import { Injectable } from '@nestjs/common'
import type { CurrentUser } from '../auth/current-user'
import type { AdjustBody, CashBody } from './invoices.schema'
import { InvoicesService } from './invoices.service'

@Injectable()
export class InvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  list(user: CurrentUser, month: string) {
    return this.invoices.list(user.propertyId, month)
  }

  ofRoom(user: CurrentUser, roomId: string) {
    return this.invoices.ofRoom(user.propertyId, roomId)
  }

  unpaid(user: CurrentUser) {
    return this.invoices.unpaid(user.propertyId)
  }

  get(user: CurrentUser, id: string) {
    return this.invoices.get(user.propertyId, id)
  }

  async adjust(user: CurrentUser, id: string, body: AdjustBody) {
    return { id: await this.invoices.adjust(user, id, body) }
  }

  async markSent(user: CurrentUser, id: string): Promise<void> {
    await this.invoices.markSent(user, id)
  }

  async payCash(user: CurrentUser, id: string, body: CashBody): Promise<void> {
    await this.invoices.payCash(user, id, body)
  }

  async undoPayment(user: CurrentUser, id: string, paymentId: string): Promise<void> {
    await this.invoices.undoPayment(user, id, paymentId)
  }

  async void(user: CurrentUser, id: string): Promise<void> {
    await this.invoices.void(user, id)
  }
}
