import { Injectable, NotFoundException } from '@nestjs/common'
import { firstDay, today } from '../../dates'
import { fieldProblem } from '../../http/field-problem'
import { AuditService } from '../audit/audit.service'
import type { CurrentUser } from '../auth/current-user'
import { InvoicesService } from '../invoices/invoices.service'
import { PricesService } from '../prices/prices.service'
import { ExpensesRepository } from './expenses.repository'
import type { ExpenseBody } from './expenses.schema'

@Injectable()
export class ExpensesService {
  constructor(
    private readonly repository: ExpensesRepository,
    private readonly invoices: InvoicesService,
    private readonly prices: PricesService,
    private readonly audit: AuditService,
  ) {}

  async ofMonth(propertyId: string, month: string) {
    const expenses = await this.repository.ofMonth(propertyId, firstDay(month))
    return expenses.map(({ id, category, amount, kwh, spentOn, note }) => ({
      ...{ id, category, amount },
      ...{ kwh, spentOn, note },
    }))
  }

  /**
   * The newest bill of the electricity company next to what the tenants paid in that month. Asking more than the
   * company does can be fined.
   */
  async electricity(propertyId: string) {
    const month = (await this.repository.lastElectricity(propertyId))?.month.slice(0, 7)
    if (!month) return { electricity: null }
    const bills = (await this.repository.ofMonth(propertyId, firstDay(month))).filter(({ kwh }) => kwh)
    const amount = bills.reduce((sum, bill) => sum + bill.amount, 0)
    const kwh = bills.reduce((sum, bill) => sum + (bill.kwh ?? 0), 0)
    const sold = await this.invoices.electricity(propertyId, month)
    const price = (await this.prices.forMonth(propertyId, month))?.electricity ?? null
    return { electricity: { month, amount, kwh, average: Math.round(amount / kwh), price, sold } }
  }

  async add(by: CurrentUser, { id, month, ...values }: ExpenseBody): Promise<void> {
    if (values.spentOn > today()) throw fieldProblem('spentOn', 'in_future')
    if (firstDay(month) > today()) throw fieldProblem('month', 'in_future')
    const { propertyId, userId } = by
    await this.repository.transaction(async (tx) => {
      const expense = { ...values, id, propertyId, month: firstDay(month), createdBy: userId }
      if (await this.repository.insert(tx, expense)) await this.audit.record(tx, by, 'expense.add', id)
    })
  }

  async void(by: CurrentUser, id: string): Promise<void> {
    await this.repository.transaction(async (tx) => {
      if (!(await this.repository.markVoid(tx, by.propertyId, id)))
        throw new NotFoundException({ code: 'not_found' })
      await this.audit.record(tx, by, 'expense.void', id)
    })
  }
}
