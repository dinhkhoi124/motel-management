import { Injectable } from '@nestjs/common'
import type { CurrentUser } from '../auth/current-user'
import type { NewUserBody } from './users.schema'
import { UsersService } from './users.service'

@Injectable()
export class UsersController {
  constructor(private readonly users: UsersService) {}

  list(user: CurrentUser) {
    return this.users.list(user)
  }

  async add(user: CurrentUser, body: NewUserBody) {
    return { temporaryPassword: await this.users.add(user, body) }
  }

  async resetPassword(user: CurrentUser, id: string) {
    return { temporaryPassword: await this.users.resetPassword(user, id) }
  }

  async signOutEverywhere(user: CurrentUser, id: string): Promise<void> {
    await this.users.signOutEverywhere(user, id)
  }

  async disable(user: CurrentUser, id: string): Promise<void> {
    await this.users.disable(user, id)
  }

  async enable(user: CurrentUser, id: string): Promise<void> {
    await this.users.enable(user, id)
  }
}
