import { Controller, Get, HttpCode, Post } from '@nestjs/common'
import { Id } from '../../http/id'
import { ValidBody } from '../../http/valid-body'
import { User } from '../auth/auth.decorators'
import type { CurrentUser } from '../auth/current-user'
import { MoveOutsController } from './move-outs.controller'
import {
  type ConfirmedMoveOutBody,
  confirmedMoveOutSchema,
  type MoveOutBody,
  moveOutSchema,
} from './move-outs.schema'

@Controller('move-outs')
export class MoveOutsRoute {
  constructor(private readonly controller: MoveOutsController) {}

  @Get('room/:roomId')
  ofRoom(@User() user: CurrentUser, @Id('roomId') roomId: string) {
    return this.controller.ofRoom(user, roomId)
  }

  @Post(':leaseId/preview')
  @HttpCode(200)
  preview(
    @User() user: CurrentUser,
    @Id('leaseId') leaseId: string,
    @ValidBody(moveOutSchema) body: MoveOutBody,
  ) {
    return this.controller.preview(user, leaseId, body)
  }

  @Post(':leaseId')
  @HttpCode(204)
  confirm(
    @User() user: CurrentUser,
    @Id('leaseId') leaseId: string,
    @ValidBody(confirmedMoveOutSchema) body: ConfirmedMoveOutBody,
  ) {
    return this.controller.confirm(user, leaseId, body)
  }

  @Post(':leaseId/undo')
  @HttpCode(204)
  undo(@User() user: CurrentUser, @Id('leaseId') leaseId: string) {
    return this.controller.undo(user, leaseId)
  }
}
