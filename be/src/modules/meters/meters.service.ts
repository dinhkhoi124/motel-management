import { ConflictException, Injectable } from '@nestjs/common'
import type { EntityManager } from 'typeorm'
import type { MeterReading, ReadingKind } from '../../database/entities/meter-reading.entity'
import { fieldProblem } from '../../http/field-problem'
import { MetersRepository, type NewReading } from './meters.repository'

type Values = Pick<MeterReading, 'readOn' | 'electricity' | 'water'>

@Injectable()
export class MetersService {
  constructor(private readonly repository: MetersRepository) {}

  async record(tx: EntityManager, reading: NewReading): Promise<void> {
    await this.repository.insert(tx, reading)
  }

  async latest(propertyId: string, roomId: string, tx?: EntityManager): Promise<MeterReading | null> {
    return (await this.repository.lastTwo(propertyId, roomId, tx))[0] ?? null
  }

  /** Only until the first lease, because a lease starts from these numbers. */
  async correctInitial(
    tx: EntityManager,
    propertyId: string,
    roomId: string,
    values: { electricity: number; water: number },
  ): Promise<void> {
    await this.correct(tx, propertyId, roomId, 'initial', values)
  }

  /**
   * The first tenant takes over the first reading of the room. Somebody who already lives there brings an older
   * reading with lower numbers, from the last time they paid.
   */
  async moveIn(tx: EntityManager, propertyId: string, roomId: string, values: Values): Promise<void> {
    const last = await this.latest(propertyId, roomId, tx)
    if (last?.kind === 'initial') return this.repository.update(tx, last.id, { kind: 'move_in', ...values })
    await this.recordAfter(tx, last, { propertyId, roomId, kind: 'move_in', ...values })
  }

  /** Possible until the next reading, which is calculated from this one. */
  async correctMoveIn(tx: EntityManager, propertyId: string, roomId: string, values: Values): Promise<void> {
    await this.correct(tx, propertyId, roomId, 'move_in', values)
  }

  async moveOut(tx: EntityManager, propertyId: string, roomId: string, values: Values): Promise<void> {
    const last = await this.latest(propertyId, roomId, tx)
    await this.recordAfter(tx, last, { propertyId, roomId, kind: 'move_out', ...values })
  }

  private async recordAfter(
    tx: EntityManager,
    last: MeterReading | null,
    reading: NewReading,
  ): Promise<void> {
    refuseLower(last, reading)
    await this.repository.insert(tx, reading)
  }

  private async correct(
    tx: EntityManager,
    propertyId: string,
    roomId: string,
    kind: ReadingKind,
    values: Partial<Values>,
  ): Promise<void> {
    const [reading, before] = await this.repository.lastTwo(propertyId, roomId, tx)
    if (reading?.kind !== kind) throw new ConflictException({ code: 'reading_in_use' })
    if (before) refuseLower(before, { ...reading, ...values })
    await this.repository.update(tx, reading.id, values)
  }
}

/** Meters only count up. */
function refuseLower(last: MeterReading | null, next: Values): void {
  if (!last) return
  if (next.readOn < last.readOn) throw fieldProblem('readOn', 'before_last_reading')
  if (next.electricity < last.electricity) throw fieldProblem('electricity', 'below_last')
  if (next.water < last.water) throw fieldProblem('water', 'below_last')
}
