import { Injectable } from '@nestjs/common'
import { DataSource, type EntityManager, IsNull, Not } from 'typeorm'
import { CollectionSettings } from '../../database/entities/collection-settings.entity'
import { Property } from '../../database/entities/property.entity'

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

  async propertyName(propertyId: string): Promise<string> {
    return (await this.db.getRepository(Property).findOneByOrFail({ id: propertyId })).name
  }

  findByAccount(accountNumber: string): Promise<CollectionSettings | null> {
    return this.db.getRepository(CollectionSettings).findOneBy({ accountNumber })
  }

  withAccount(): Promise<CollectionSettings[]> {
    return this.db.getRepository(CollectionSettings).findBy({ accountNumber: Not(IsNull()) })
  }

  async markBankChecked(propertyId: string): Promise<void> {
    await this.db.getRepository(CollectionSettings).update(propertyId, { bankCheckedAt: new Date() })
  }

  async save(tx: EntityManager, propertyId: string, values: SettingValues): Promise<void> {
    await tx.upsert(CollectionSettings, { ...values, propertyId, updatedAt: new Date() }, ['propertyId'])
  }
}
