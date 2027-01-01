import { Injectable } from '@nestjs/common'
import { DataSource, type EntityManager } from 'typeorm'
import { PriceList } from '../../database/entities/price-list.entity'

export type PriceValues = Pick<PriceList, 'electricity' | 'water' | 'trash' | 'internet'>

@Injectable()
export class PricesRepository {
  constructor(private readonly db: DataSource) {}

  transaction<T>(work: (tx: EntityManager) => Promise<T>): Promise<T> {
    return this.db.transaction(work)
  }

  /** The newest first. */
  list(propertyId: string): Promise<PriceList[]> {
    return this.db.getRepository(PriceList).find({ where: { propertyId }, order: { startsOn: 'DESC' } })
  }

  async save(tx: EntityManager, propertyId: string, startsOn: string, values: PriceValues): Promise<void> {
    await tx.upsert(PriceList, { propertyId, startsOn, ...values }, ['propertyId', 'startsOn'])
  }
}
