import { Controller, HttpCode, Post } from '@nestjs/common'
import { ValidBody } from '../../http/valid-body'
import { User } from '../auth/auth.decorators'
import type { CurrentUser } from '../auth/current-user'
import { DraftsController } from './drafts.controller'
import {
  type ListingBody,
  listingSchema,
  type ReminderBody,
  reminderSchema,
  type SummaryBody,
  summarySchema,
} from './drafts.schema'

/** All are POST, because a text may cost money and is never the same twice. */
@Controller('drafts')
export class DraftsRoute {
  constructor(private readonly controller: DraftsController) {}

  @Post('reminder')
  @HttpCode(200)
  reminder(@User() user: CurrentUser, @ValidBody(reminderSchema) body: ReminderBody) {
    return this.controller.reminder(user, body)
  }

  @Post('listing')
  @HttpCode(200)
  listing(@User() user: CurrentUser, @ValidBody(listingSchema) body: ListingBody) {
    return this.controller.listing(user, body)
  }

  @Post('summary')
  @HttpCode(200)
  summary(@User() user: CurrentUser, @ValidBody(summarySchema) body: SummaryBody) {
    return this.controller.summary(user, body)
  }
}
