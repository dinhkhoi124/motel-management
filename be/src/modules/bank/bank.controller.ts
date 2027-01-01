import { Injectable } from '@nestjs/common'
import type { CurrentUser } from '../auth/current-user'
import type { AssignBody } from './bank.schema'
import { BankService } from './bank.service'

@Injectable()
export class BankController {
  constructor(private readonly bank: BankService) {}

  receiveMessage(body: Buffer | undefined, signature?: string, timestamp?: string) {
    return this.bank.receiveMessage(body, { signature, timestamp })
  }

  open(user: CurrentUser) {
    return this.bank.open(user.propertyId)
  }

  async assign(user: CurrentUser, id: string, body: AssignBody): Promise<void> {
    await this.bank.assign(user, id, body)
  }

  async setIgnored(user: CurrentUser, id: string, ignored: boolean): Promise<void> {
    await this.bank.setIgnored(user, id, ignored)
  }
}
