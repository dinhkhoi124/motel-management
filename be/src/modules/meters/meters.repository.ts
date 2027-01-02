import { Injectable } from '@nestjs/common'
import { DataSource, type EntityManager, In } from 'typeorm'
import { MeterReading } from '../../database/entities/meter-reading.entity'
import { ReadingDraft } from '../../database/entities/reading-draft.entity'

export type NewReading = Pick<
  MeterReading,
  'propertyId' | 'roomId' | 'kind' | 'readOn' | 'electricity' | 'water'
> &
  Partial<Pick<MeterReading, 'leaseId' | 'electricityUsed' | 'waterUsed'>>

export type DraftValues = Pick<
  ReadingDraft,
  'electricity' | 'water' | 'electricityReplaced' | 'waterReplaced' | 'electricityUsed' | 'waterUsed'
>

@Injectable()
export class MetersRepository {
  constructor(private readonly db: DataSource) {}

  async insert(tx: EntityManager, reading: NewReading): Promise<string> {
    const { identifiers } = await tx.insert(MeterReading, reading)
    return identifiers[0]?.id
  }

  find(tx: EntityManager, id: string): Promise<MeterReading> {
    return tx.findOneByOrFail(MeterReading, { id })
  }

  async remove(tx: EntityManager, id: string): Promise<void> {
    await tx.delete(MeterReading, id)
  }

  /** The first numbers of a room that was never let. */
  async removeInitial(tx: EntityManager, propertyId: string, roomId: string): Promise<void> {
    await tx.delete(MeterReading, { propertyId, roomId, kind: 'initial' })
  }

  ofLeases(propertyId: string, leaseIds: string[], tx?: EntityManager): Promise<MeterReading[]> {
    return (tx ?? this.db.manager).findBy(MeterReading, { propertyId, leaseId: In(leaseIds) })
  }

  drafts(propertyId: string, month: string, tx?: EntityManager): Promise<ReadingDraft[]> {
    return (tx ?? this.db.manager).findBy(ReadingDraft, { propertyId, month })
  }

  async saveDraft(tx: EntityManager, draft: ReadingDraft): Promise<void> {
    await tx.upsert(ReadingDraft, draft, ['leaseId', 'month'])
  }

  async removeDraft(tx: EntityManager, leaseId: string, month: string): Promise<void> {
    await tx.delete(ReadingDraft, { leaseId, month })
  }

  async update(
    tx: EntityManager,
    id: string,
    values: Partial<Pick<MeterReading, 'leaseId' | 'kind' | 'readOn' | 'electricity' | 'water'>>,
  ): Promise<void> {
    await tx.update(MeterReading, id, values)
  }

  /** `created_at` decides when a tenant leaves and the next one arrives on the same day. */
  lastTwo(propertyId: string, roomId: string, tx?: EntityManager): Promise<MeterReading[]> {
    return (tx ?? this.db.manager).find(MeterReading, {
      where: { propertyId, roomId },
      order: { readOn: 'DESC', createdAt: 'DESC' },
      take: 2,
    })
  }
}
