import { ConflictException, Injectable } from '@nestjs/common'
import type { EntityManager } from 'typeorm'
import type { MeterReading, ReadingKind } from '../../database/entities/meter-reading.entity'
import type { ReadingDraft } from '../../database/entities/reading-draft.entity'
import { addMonths, firstDay, lastDay, today } from '../../dates'
import { fieldProblem } from '../../http/field-problem'
import type { CurrentUser } from '../auth/current-user'
import { type DraftValues, MetersRepository, type NewReading } from './meters.repository'

/** Whose numbers they are. */
export interface Stay {
  propertyId: string
  roomId: string
  leaseId: string
}

type Values = Pick<MeterReading, 'readOn' | 'electricity' | 'water'>

/** `…Used` only when the meter was replaced since the last reading. */
export type MoveOutNumbers = Pick<MeterReading, 'electricity' | 'water' | 'electricityUsed' | 'waterUsed'>

export type { DraftValues }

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
  async moveIn(tx: EntityManager, { propertyId, roomId, leaseId }: Stay, values: Values): Promise<void> {
    const last = await this.latest(propertyId, roomId, tx)
    if (last?.kind === 'initial')
      return this.repository.update(tx, last.id, { leaseId, kind: 'move_in', ...values })
    await this.recordAfter(tx, last, { propertyId, roomId, leaseId, kind: 'move_in', ...values })
  }

  /** Possible until the next reading, which is calculated from this one. */
  async correctMoveIn(tx: EntityManager, propertyId: string, roomId: string, values: Values): Promise<void> {
    await this.correct(tx, propertyId, roomId, 'move_in', values)
  }

  async moveOut(
    tx: EntityManager,
    { propertyId, roomId, leaseId }: Stay,
    values: MoveOutNumbers & { readOn: string },
  ): Promise<void> {
    const last = await this.latest(propertyId, roomId, tx)
    await this.recordAfter(tx, last, { propertyId, roomId, leaseId, kind: 'move_out', ...values })
  }

  /** The reading of somebody who left, while nobody has moved in after them. */
  async lastMoveOut(tx: EntityManager, { propertyId, roomId, leaseId }: Stay): Promise<MeterReading> {
    const last = await this.latest(propertyId, roomId, tx)
    if (last?.kind !== 'move_out' || last.leaseId !== leaseId)
      throw new ConflictException({ code: 'room_occupied' })
    return last
  }

  async remove(tx: EntityManager, id: string): Promise<void> {
    await this.repository.remove(tx, id)
  }

  /** The readings of each lease, without a fixed order. */
  async removeInitial(tx: EntityManager, propertyId: string, roomId: string): Promise<void> {
    await this.repository.removeInitial(tx, propertyId, roomId)
  }

  ofLeases(propertyId: string, leaseIds: string[], tx?: EntityManager): Promise<MeterReading[]> {
    return this.repository.ofLeases(propertyId, leaseIds, tx)
  }

  drafts(propertyId: string, month: string, tx?: EntityManager): Promise<ReadingDraft[]> {
    return this.repository.drafts(propertyId, firstDay(month), tx)
  }

  /** `revision` is the one the person was looking at, or 0 when there was none. */
  async saveDraft(
    tx: EntityManager,
    by: CurrentUser,
    leaseId: string,
    month: string,
    { revision, ...values }: DraftValues & { revision: number },
  ): Promise<void> {
    const old = (await this.drafts(by.propertyId, month, tx)).find((draft) => draft.leaseId === leaseId)
    if (old && isSame(old, values)) return
    // Somebody else has typed other numbers in the meantime. The person chooses.
    if (old && old.revision !== revision)
      throw new ConflictException({ code: 'reading_changed', current: draftView(old) })
    await this.repository.saveDraft(tx, {
      ...values,
      propertyId: by.propertyId,
      leaseId,
      month: firstDay(month),
      revision: (old?.revision ?? 0) + 1,
      updatedBy: by.userId,
      updatedAt: new Date(),
    })
  }

  /** Turns the complete draft of a bill into the reading that the next one starts from. */
  async finish(
    tx: EntityManager,
    { propertyId, roomId, leaseId }: Stay,
    month: string,
    draft: Pick<MeterReading, 'electricity' | 'water' | 'electricityUsed' | 'waterUsed'>,
  ): Promise<string> {
    const last = await this.latest(propertyId, roomId, tx)
    // For the bill of February, a reading on 2 February counts as the end of January.
    const now = [today(), lastDay(addMonths(month, -1))].sort()[0] ?? today()
    const readOn = last && last.readOn > now ? last.readOn : now
    const { electricity, water, electricityUsed, waterUsed } = draft
    const reading = { electricity, water, electricityUsed, waterUsed, readOn, kind: 'monthly' as const }
    const id = await this.repository.insert(tx, { propertyId, roomId, leaseId, ...reading })
    await this.repository.removeDraft(tx, leaseId, firstDay(month))
    return id
  }

  /** The other way round, to correct a wrong number. The reading of a move-out stays. */
  async reopen(tx: EntityManager, by: CurrentUser, readingId: string, month: string): Promise<void> {
    const reading = await this.repository.find(tx, readingId)
    if (reading.kind !== 'monthly' || !reading.leaseId) return
    const { leaseId, electricity, water, electricityUsed, waterUsed } = reading
    // Without this reading, nothing connects the old meter to the numbers that follow.
    const isReplaced = electricityUsed !== null || waterUsed !== null
    const last = await this.latest(by.propertyId, reading.roomId, tx)
    if (isReplaced && last?.id !== readingId) throw new ConflictException({ code: 'reading_in_use' })
    await this.repository.remove(tx, readingId)
    await this.repository.saveDraft(tx, {
      propertyId: by.propertyId,
      leaseId,
      month: firstDay(month),
      electricity,
      water,
      electricityUsed,
      waterUsed,
      electricityReplaced: electricityUsed !== null,
      waterReplaced: waterUsed !== null,
      revision: 1,
      updatedBy: by.userId,
      updatedAt: new Date(),
    })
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

/** Meters only count up, unless they were replaced. */
function refuseLower(
  last: MeterReading | null,
  next: Omit<NewReading, 'propertyId' | 'roomId' | 'kind'>,
): void {
  if (!last) return
  if (next.readOn < last.readOn) throw fieldProblem('readOn', 'before_last_reading')
  const { electricityUsed = null, waterUsed = null } = next
  if (electricityUsed === null && next.electricity < last.electricity)
    throw fieldProblem('electricity', 'below_last')
  if (waterUsed === null && next.water < last.water) throw fieldProblem('water', 'below_last')
}

export const draftView = (draft: ReadingDraft) => ({
  electricity: draft.electricity,
  water: draft.water,
  electricityReplaced: draft.electricityReplaced,
  waterReplaced: draft.waterReplaced,
  electricityUsed: draft.electricityUsed,
  waterUsed: draft.waterUsed,
  revision: draft.revision,
})

/** Also true for a second try of a request whose answer got lost. */
function isSame(old: ReadingDraft, values: DraftValues): boolean {
  return (Object.keys(values) as (keyof DraftValues)[]).every((key) => old[key] === values[key])
}
