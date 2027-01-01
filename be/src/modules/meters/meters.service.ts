import { ConflictException, Injectable } from '@nestjs/common'
import type { EntityManager } from 'typeorm'
import { MetersRepository, type NewReading } from './meters.repository'

@Injectable()
export class MetersService {
  constructor(private readonly repository: MetersRepository) {}

  async record(tx: EntityManager, reading: NewReading): Promise<void> {
    await this.repository.insert(tx, reading)
  }

  latest(propertyId: string, roomId: string, tx?: EntityManager) {
    return this.repository.latest(propertyId, roomId, tx)
  }

  /** Only until the first lease, because a lease starts from these numbers. */
  async correctInitial(
    tx: EntityManager,
    propertyId: string,
    roomId: string,
    values: { electricity: number; water: number },
  ): Promise<void> {
    const reading = await this.repository.latest(propertyId, roomId, tx)
    if (reading?.kind !== 'initial') throw new ConflictException({ code: 'reading_in_use' })
    await this.repository.update(tx, reading.id, values)
  }
}
