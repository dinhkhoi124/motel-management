import { Injectable } from '@nestjs/common'
import type { CurrentUser } from '../auth/current-user'
import type { ListingBody, ReminderBody, SummaryBody } from './drafts.schema'
import { DraftsService } from './drafts.service'

@Injectable()
export class DraftsController {
  constructor(private readonly drafts: DraftsService) {}

  reminder(user: CurrentUser, { invoiceId, attempt }: ReminderBody) {
    return this.drafts.reminder(user.propertyId, invoiceId, attempt)
  }

  listing(user: CurrentUser, body: ListingBody) {
    return this.drafts.listing(user.propertyId, body)
  }

  summary(user: CurrentUser, { period }: SummaryBody) {
    return this.drafts.summary(user.propertyId, period)
  }
}
