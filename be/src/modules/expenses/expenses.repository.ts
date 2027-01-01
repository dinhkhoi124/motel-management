import { Injectable } from '@nestjs/common'
import { DataSource, type EntityManager, IsNull, Not } from 'typeorm'
import { Expense } from '../../database/entities/expense.entity'

export type NewExpense = Omit<Expense, 'createdAt' | 'voidedAt' | 'property' | 'user'>

@Injectable()
export class ExpensesRepository {
  constructor(private readonly db: DataSource) {}

  transaction<T>(work: (tx: EntityManager) => Promise<T>): Promise<T> {
    return this.db.transaction(work)
  }

  /** The ones that count, the newest first. */
  ofMonth(propertyId: string, month: string): Promise<Expense[]> {
    return this.db.getRepository(Expense).find({
      where: { propertyId, month, voidedAt: IsNull() },
      order: { spentOn: 'DESC', createdAt: 'DESC' },
    })
  }

  /** The newest bill of the electricity company with a number of kWh. */
  lastElectricity(propertyId: string): Promise<Expense | null> {
    return this.db.getRepository(Expense).findOne({
      where: { propertyId, kwh: Not(IsNull()), voidedAt: IsNull() },
      order: { month: 'DESC' },
    })
  }

  /** Returns false when it is there already. */
  async insert(tx: EntityManager, expense: NewExpense): Promise<boolean> {
    const { raw } = await tx
      .createQueryBuilder()
      .insert()
      .into(Expense)
      .values(expense)
      .orIgnore()
      .returning('id')
      .execute()
    return raw.length === 1
  }

  async markVoid(tx: EntityManager, propertyId: string, id: string): Promise<boolean> {
    const where = { propertyId, id, voidedAt: IsNull() }
    return (await tx.update(Expense, where, { voidedAt: new Date() })).affected === 1
  }
}
