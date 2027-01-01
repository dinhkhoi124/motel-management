import { Injectable } from '@nestjs/common'
import type { CurrentUser } from '../auth/current-user'
import type { ConfirmedMoveOutBody, MoveOutBody } from './move-outs.schema'
import { MoveOutsService } from './move-outs.service'

@Injectable()
export class MoveOutsController {
  constructor(private readonly moveOuts: MoveOutsService) {}

  ofRoom(user: CurrentUser, roomId: string) {
    return this.moveOuts.ofRoom(user.propertyId, roomId)
  }

  preview(user: CurrentUser, leaseId: string, body: MoveOutBody) {
    return this.moveOuts.preview(user, leaseId, body)
  }

  async confirm(user: CurrentUser, leaseId: string, body: ConfirmedMoveOutBody): Promise<void> {
    await this.moveOuts.confirm(user, leaseId, body)
  }

  async undo(user: CurrentUser, leaseId: string): Promise<void> {
    await this.moveOuts.undo(user, leaseId)
  }
}
