import { Controller, Get, HttpCode, Post } from '@nestjs/common'
import { Id } from '../../http/id'
import { Month } from '../../http/month'
import { ValidBody } from '../../http/valid-body'
import { User } from '../auth/auth.decorators'
import type { CurrentUser } from '../auth/current-user'
import { ExpensesController } from './expenses.controller'
import { type ExpenseBody, expenseSchema } from './expenses.schema'

@Controller('expenses')
export class ExpensesRoute {
  constructor(private readonly controller: ExpensesController) {}

  @Get('electricity')
  electricity(@User() user: CurrentUser) {
    return this.controller.electricity(user)
  }

  @Get('month/:month')
  ofMonth(@User() user: CurrentUser, @Month() month: string) {
    return this.controller.ofMonth(user, month)
  }

  @Post()
  @HttpCode(204)
  add(@User() user: CurrentUser, @ValidBody(expenseSchema) body: ExpenseBody) {
    return this.controller.add(user, body)
  }

  @Post(':id/void')
  @HttpCode(204)
  void(@User() user: CurrentUser, @Id() id: string) {
    return this.controller.void(user, id)
  }
}
