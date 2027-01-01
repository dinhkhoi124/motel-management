import { Injectable } from '@nestjs/common'
import type { CurrentUser } from '../auth/current-user'
import { OverviewService } from './overview.service'

@Injectable()
export class OverviewController {
  constructor(private readonly overview: OverviewService) {}

  get(user: CurrentUser, period?: string) {
    return this.overview.get(user.propertyId, period)
  }
}
