import { Injectable } from '@nestjs/common'
import type { Request, Response } from 'express'
import { clearToken, writeToken } from './auth.cookie'
import type { NewPasswordBody, SignInBody } from './auth.schema'
import { AuthService } from './auth.service'
import type { CurrentUser } from './current-user'
import { deviceOf } from './device'

@Injectable()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  async signIn(body: SignInBody, request: Request, response: Response): Promise<void> {
    const device = deviceOf(request.headers['user-agent'])
    const token = await this.auth.signIn(body.phone, body.password, request.ip ?? '', device)
    writeToken(response, token)
  }

  me(user: CurrentUser) {
    return {
      name: user.name,
      role: user.role,
      propertyName: user.propertyName,
      mustChangePassword: user.mustChangePassword,
    }
  }

  async setPassword(user: CurrentUser, body: NewPasswordBody): Promise<void> {
    await this.auth.replaceTemporaryPassword(user, body.password)
  }

  async signOut(user: CurrentUser, response: Response): Promise<void> {
    await this.auth.signOut(user)
    clearToken(response)
  }
}
