import { Injectable } from '@nestjs/common'
import type { PriceList } from '../../database/entities/price-list.entity'
import { addMonths, today } from '../../dates'
import { fieldProblem } from '../../http/field-problem'
import { AuditService } from '../audit/audit.service'
import type { CurrentUser } from '../auth/current-user'
import { PricesRepository, type PriceValues } from './prices.repository'

@Injectable()
export class PricesService {
  constructor(
    private readonly repository: PricesRepository,
    private readonly audit: AuditService,
  ) {}

  /** Every price list, the newest first, and the months whose prices can be set. */
  async list(propertyId: string) {
    const lists = await this.repository.list(propertyId)
    return {
      months: openMonths(lists),
      lists: lists.map(({ startsOn, electricity, water, trash, internet }) => ({
        month: startsOn.slice(0, 7),
        electricity,
        water,
        trash,
        internet,
      })),
    }
  }

  /** Sets the prices from a month on. Earlier months keep theirs. */
  async save(by: CurrentUser, month: string, values: PriceValues): Promise<void> {
    const lists = await this.repository.list(by.propertyId)
    if (!openMonths(lists).includes(month)) throw fieldProblem('month', 'month_closed')
    await this.repository.transaction(async (tx) => {
      await this.repository.save(tx, by.propertyId, `${month}-01`, values)
      await this.audit.record(tx, by, 'prices.save', null)
    })
  }
}

/**
 * This month and the next. Last month too while it has no older prices, because the first bills are often for
 * the month that has just ended.
 */
function openMonths(lists: PriceList[]): string[] {
  const now = today().slice(0, 7)
  const last = addMonths(now, -1)
  const isFirst = !lists.some(({ startsOn }) => startsOn < `${last}-01`)
  return [...(isFirst ? [last] : []), now, addMonths(now, 1)]
}
