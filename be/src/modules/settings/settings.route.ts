import { Controller, Get, HttpCode, Put } from '@nestjs/common'
import { ValidBody } from '../../http/valid-body'
import { SupportOnly, User } from '../auth/auth.decorators'
import type { CurrentUser } from '../auth/current-user'
import { SettingsController } from './settings.controller'
import { type AccountBody, accountSchema, type MessageBody, messageSchema } from './settings.schema'

@Controller('settings')
export class SettingsRoute {
  constructor(private readonly controller: SettingsController) {}

  @Get()
  get(@User() user: CurrentUser) {
    return this.controller.get(user)
  }

  /** Not for owners, so that a stolen phone cannot send the rent to another account. */
  @Put('account')
  @SupportOnly()
  @HttpCode(204)
  saveAccount(@User() user: CurrentUser, @ValidBody(accountSchema) body: AccountBody) {
    return this.controller.saveAccount(user, body)
  }

  @Put('message')
  @HttpCode(204)
  saveMessage(@User() user: CurrentUser, @ValidBody(messageSchema) body: MessageBody) {
    return this.controller.saveMessage(user, body)
  }
}
