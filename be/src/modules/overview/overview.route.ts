import { Controller, Get, Param } from '@nestjs/common'
import { User } from '../auth/auth.decorators'
import type { CurrentUser } from '../auth/current-user'
import { OverviewController } from './overview.controller'

@Controller('overview')
export class OverviewRoute {
  constructor(private readonly controller: OverviewController) {}

  @Get()
  newest(@User() user: CurrentUser) {
    return this.controller.get(user)
  }

  @Get(':period')
  get(@User() user: CurrentUser, @Param('period') period: string) {
    return this.controller.get(user, period)
  }
}
