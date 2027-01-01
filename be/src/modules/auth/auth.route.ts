import { Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common'
import type { Request, Response } from 'express'
import { ValidBody } from '../../http/valid-body'
import { AuthController } from './auth.controller'
import { AllowTemporaryPassword, Public, User } from './auth.decorators'
import { type NewPasswordBody, newPasswordSchema, type SignInBody, signInSchema } from './auth.schema'
import type { CurrentUser } from './current-user'

@Controller('auth')
@AllowTemporaryPassword()
export class AuthRoute {
  constructor(private readonly controller: AuthController) {}

  @Post('sign-in')
  @HttpCode(204)
  @Public()
  signIn(
    @ValidBody(signInSchema) body: SignInBody,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.controller.signIn(body, request, response)
  }

  @Get('me')
  me(@User() user: CurrentUser) {
    return this.controller.me(user)
  }

  @Post('password')
  @HttpCode(204)
  setPassword(@User() user: CurrentUser, @ValidBody(newPasswordSchema) body: NewPasswordBody) {
    return this.controller.setPassword(user, body)
  }

  @Post('sign-out')
  @HttpCode(204)
  signOut(@User() user: CurrentUser, @Res({ passthrough: true }) response: Response) {
    return this.controller.signOut(user, response)
  }
}
