import { Injectable } from '@nestjs/common'
import { DataSource, type EntityManager } from 'typeorm'
import { MeterReading } from '../../database/entities/meter-reading.entity'

export type NewReading = Pick<
  MeterReading,
  'propertyId' | 'roomId' | 'kind' | 'readOn' | 'electricity' | 'water'
>

@Injectable()
export class MetersRepository {
  constructor(private readonly db: DataSource) {}

  async insert(tx: EntityManager, reading: NewReading): Promise<void> {
    await tx.insert(MeterReading, reading)
  }

  async update(
    tx: EntityManager,
    id: string,
    values: Partial<Pick<MeterReading, 'kind' | 'readOn' | 'electricity' | 'water'>>,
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
