import { Injectable } from '@nestjs/common'
import { DataSource, type EntityManager } from 'typeorm'
import { CollectionSettings } from '../../database/entities/collection-settings.entity'

export type SettingValues = Partial<
  Pick<CollectionSettings, 'bankBin' | 'accountNumber' | 'accountName' | 'message'>
>

@Injectable()
export class SettingsRepository {
  constructor(private readonly db: DataSource) {}

  transaction<T>(work: (tx: EntityManager) => Promise<T>): Promise<T> {
    return this.db.transaction(work)
  }

  find(propertyId: string): Promise<CollectionSettings | null> {
    return this.db.getRepository(CollectionSettings).findOneBy({ propertyId })
  }

  findByAccount(accountNumber: string): Promise<CollectionSettings | null> {
    return this.db.getRepository(CollectionSettings).findOneBy({ accountNumber })
  }

  async save(tx: EntityManager, propertyId: string, values: SettingValues): Promise<void> {
    await tx.upsert(CollectionSettings, { ...values, propertyId, updatedAt: new Date() }, ['propertyId'])
  }
}
