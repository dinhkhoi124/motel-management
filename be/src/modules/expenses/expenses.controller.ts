import { Injectable } from '@nestjs/common'
import type { CurrentUser } from '../auth/current-user'
import type { ExpenseBody } from './expenses.schema'
import { ExpensesService } from './expenses.service'

@Injectable()
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  ofMonth(user: CurrentUser, month: string) {
    return this.expenses.ofMonth(user.propertyId, month)
  }

  electricity(user: CurrentUser) {
    return this.expenses.electricity(user.propertyId)
  }

  async add(user: CurrentUser, body: ExpenseBody): Promise<void> {
    await this.expenses.add(user, body)
  }

  async void(user: CurrentUser, id: string): Promise<void> {
    await this.expenses.void(user, id)
  }
}
