import { Controller, Get, Post, Put } from '@nestjs/common'
import { Id } from '../../http/id'
import { BillMonth } from '../../http/month'
import { ValidBody } from '../../http/valid-body'
import { User } from '../auth/auth.decorators'
import type { CurrentUser } from '../auth/current-user'
import { BillingController } from './billing.controller'
import { type CreateBody, createSchema, type ReadingBody, readingSchema } from './billing.schema'

@Controller('billing/:month')
export class BillingRoute {
  constructor(private readonly controller: BillingController) {}

  @Get()
  month(@User() user: CurrentUser, @BillMonth() month: string) {
    return this.controller.month(user, month)
  }

  /** Called a moment after each change, so a reading may still be incomplete. */
  @Put('readings/:leaseId')
  saveReading(
    @User() user: CurrentUser,
    @BillMonth() month: string,
    @Id('leaseId') leaseId: string,
    @ValidBody(readingSchema) body: ReadingBody,
  ) {
    return this.controller.saveReading(user, month, leaseId, body)
  }

  @Post('invoices')
  createInvoices(
    @User() user: CurrentUser,
    @BillMonth() month: string,
    @ValidBody(createSchema) body: CreateBody,
  ) {
    return this.controller.createInvoices(user, month, body)
  }
}
