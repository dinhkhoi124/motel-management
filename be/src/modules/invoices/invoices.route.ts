import { Controller, Get, HttpCode, Post } from '@nestjs/common'
import { Id } from '../../http/id'
import { BillMonth } from '../../http/month'
import { ValidBody } from '../../http/valid-body'
import { User } from '../auth/auth.decorators'
import type { CurrentUser } from '../auth/current-user'
import { InvoicesController } from './invoices.controller'
import { type AdjustBody, adjustSchema, type CashBody, cashSchema } from './invoices.schema'

@Controller('invoices')
export class InvoicesRoute {
  constructor(private readonly controller: InvoicesController) {}

  @Get('month/:month')
  list(@User() user: CurrentUser, @BillMonth() month: string) {
    return this.controller.list(user, month)
  }

  @Get('room/:roomId')
  ofRoom(@User() user: CurrentUser, @Id('roomId') roomId: string) {
    return this.controller.ofRoom(user, roomId)
  }

  @Get('unpaid')
  unpaid(@User() user: CurrentUser) {
    return this.controller.unpaid(user)
  }

  @Get(':id')
  get(@User() user: CurrentUser, @Id() id: string) {
    return this.controller.get(user, id)
  }

  @Post(':id/adjust')
  adjust(@User() user: CurrentUser, @Id() id: string, @ValidBody(adjustSchema) body: AdjustBody) {
    return this.controller.adjust(user, id, body)
  }

  @Post(':id/sent')
  @HttpCode(204)
  markSent(@User() user: CurrentUser, @Id() id: string) {
    return this.controller.markSent(user, id)
  }

  @Post(':id/cash')
  @HttpCode(204)
  payCash(@User() user: CurrentUser, @Id() id: string, @ValidBody(cashSchema) body: CashBody) {
    return this.controller.payCash(user, id, body)
  }

  @Post(':id/payments/:paymentId/undo')
  @HttpCode(204)
  undoPayment(@User() user: CurrentUser, @Id() id: string, @Id('paymentId') paymentId: string) {
    return this.controller.undoPayment(user, id, paymentId)
  }

  @Post(':id/void')
  @HttpCode(204)
  void(@User() user: CurrentUser, @Id() id: string) {
    return this.controller.void(user, id)
  }
}
