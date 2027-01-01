import { Injectable } from '@nestjs/common'
import type { CurrentUser } from '../auth/current-user'
import type { AccountBody, MessageBody } from './settings.schema'
import { SettingsService } from './settings.service'

@Injectable()
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  get(user: CurrentUser) {
    return this.settings.get(user.propertyId)
  }

  async saveAccount(user: CurrentUser, body: AccountBody): Promise<void> {
    await this.settings.saveAccount(user, body)
  }

  async saveMessage(user: CurrentUser, { message }: MessageBody): Promise<void> {
    await this.settings.saveMessage(user, message)
  }
}
