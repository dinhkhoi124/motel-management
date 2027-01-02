import { Controller, Get, Header, HttpCode, Post } from '@nestjs/common'
import { Id } from '../../http/id'
import { ValidBody } from '../../http/valid-body'
import { SupportOnly, User } from '../auth/auth.decorators'
import type { CurrentUser } from '../auth/current-user'
import { UsersController } from './users.controller'
import { type NewUserBody, newUserSchema } from './users.schema'

@Controller('users')
@SupportOnly()
export class UsersRoute {
  constructor(private readonly controller: UsersController) {}

  @Get()
  list(@User() user: CurrentUser) {
    return this.controller.list(user)
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  add(@User() user: CurrentUser, @ValidBody(newUserSchema) body: NewUserBody) {
    return this.controller.add(user, body)
  }

  @Post(':id/reset-password')
  @Header('Cache-Control', 'no-store')
  resetPassword(@User() user: CurrentUser, @Id() id: string) {
    return this.controller.resetPassword(user, id)
  }

  @Post(':id/sign-out')
  @HttpCode(204)
  signOutEverywhere(@User() user: CurrentUser, @Id() id: string) {
    return this.controller.signOutEverywhere(user, id)
  }

  @Post(':id/disable')
  @HttpCode(204)
  disable(@User() user: CurrentUser, @Id() id: string) {
    return this.controller.disable(user, id)
  }

  @Post(':id/enable')
  @HttpCode(204)
  enable(@User() user: CurrentUser, @Id() id: string) {
    return this.controller.enable(user, id)
  }
}
