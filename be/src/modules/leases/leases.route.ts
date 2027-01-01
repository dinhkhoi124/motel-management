import { Controller, Get, HttpCode, Post, Put } from '@nestjs/common'
import { Id } from '../../http/id'
import { ValidBody } from '../../http/valid-body'
import { User } from '../auth/auth.decorators'
import type { CurrentUser } from '../auth/current-user'
import { LeasesController } from './leases.controller'
import {
  type EndBody,
  endSchema,
  type LeaseBody,
  leaseSchema,
  type NewLeaseBody,
  newLeaseSchema,
  type RenewalBody,
  renewalSchema,
} from './leases.schema'

@Controller('leases')
export class LeasesRoute {
  constructor(private readonly controller: LeasesController) {}

  @Get()
  list(@User() user: CurrentUser) {
    return this.controller.list(user)
  }

  @Post()
  add(@User() user: CurrentUser, @ValidBody(newLeaseSchema) body: NewLeaseBody) {
    return this.controller.add(user, body)
  }

  @Put(':id')
  @HttpCode(204)
  change(@User() user: CurrentUser, @Id() id: string, @ValidBody(leaseSchema) body: LeaseBody) {
    return this.controller.change(user, id, body)
  }

  @Post(':id/renew')
  @HttpCode(204)
  renew(@User() user: CurrentUser, @Id() id: string, @ValidBody(renewalSchema) body: RenewalBody) {
    return this.controller.renew(user, id, body)
  }

  @Post(':id/end')
  @HttpCode(204)
  end(@User() user: CurrentUser, @Id() id: string, @ValidBody(endSchema) body: EndBody) {
    return this.controller.end(user, id, body)
  }
}
