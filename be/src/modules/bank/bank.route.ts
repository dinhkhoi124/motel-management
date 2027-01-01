import { Controller, Get, Headers, HttpCode, Post, type RawBodyRequest, Req } from '@nestjs/common'
import type { Request } from 'express'
import { Id } from '../../http/id'
import { ValidBody } from '../../http/valid-body'
import { Public, User } from '../auth/auth.decorators'
import type { CurrentUser } from '../auth/current-user'
import { BankController } from './bank.controller'
import { type AssignBody, assignSchema } from './bank.schema'

@Controller('bank')
export class BankRoute {
  constructor(private readonly controller: BankController) {}

  /** SePay calls this. The signature stands in for a session. */
  @Post('sepay')
  @Public()
  @HttpCode(200)
  receiveMessage(
    @Req() request: RawBodyRequest<Request>,
    @Headers('x-sepay-signature') signature?: string,
    @Headers('x-sepay-timestamp') timestamp?: string,
  ) {
    return this.controller.receiveMessage(request.rawBody, signature, timestamp)
  }

  @Get()
  open(@User() user: CurrentUser) {
    return this.controller.open(user)
  }

  @Post(':id/assign')
  @HttpCode(204)
  assign(@User() user: CurrentUser, @Id() id: string, @ValidBody(assignSchema) body: AssignBody) {
    return this.controller.assign(user, id, body)
  }

  @Post(':id/ignore')
  @HttpCode(204)
  ignore(@User() user: CurrentUser, @Id() id: string) {
    return this.controller.setIgnored(user, id, true)
  }

  @Post(':id/restore')
  @HttpCode(204)
  restore(@User() user: CurrentUser, @Id() id: string) {
    return this.controller.setIgnored(user, id, false)
  }
}
