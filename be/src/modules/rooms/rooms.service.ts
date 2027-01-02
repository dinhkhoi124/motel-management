import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import type { EntityManager } from 'typeorm'
import type { Room } from '../../database/entities/room.entity'
import { isDuplicate, isReferenced } from '../../database/errors'
import { today } from '../../dates'
import { AuditService } from '../audit/audit.service'
import type { CurrentUser } from '../auth/current-user'
import { MetersService } from '../meters/meters.service'
import { RoomsRepository } from './rooms.repository'

export interface RoomValues {
  code: string
  rent: number
  electricity: number
  water: number
}

// 2 comes before 10, and A2 before A10.
const collator = new Intl.Collator('vi', { numeric: true })
export const byCode = (a: { code: string }, b: { code: string }) => collator.compare(a.code, b.code)

@Injectable()
export class RoomsService {
  constructor(
    private readonly repository: RoomsRepository,
    private readonly meters: MetersService,
    private readonly audit: AuditService,
  ) {}

  async list(propertyId: string) {
    const rooms = await this.repository.list(propertyId)
    return rooms.sort(byCode).map(({ id, code, rent }) => ({ id, code, rent }))
  }

  async get(propertyId: string, id: string) {
    const { code, rent } = await this.find(propertyId, id)
    const reading = await this.meters.latest(propertyId, id)
    return {
      id,
      code,
      rent,
      reading: reading && {
        readOn: reading.readOn,
        electricity: reading.electricity,
        water: reading.water,
        kind: reading.kind,
      },
    }
  }

  /** The room of this property, or a 404. */
  async find(propertyId: string, id: string): Promise<Room> {
    const room = await this.repository.find(propertyId, id)
    if (!room) throw new NotFoundException({ code: 'not_found' })
    return room
  }

  /** Makes changes to one room take turns until the transaction ends. */
  async lock(tx: EntityManager, propertyId: string, id: string): Promise<void> {
    if (!(await this.repository.lock(tx, propertyId, id))) throw new NotFoundException({ code: 'not_found' })
  }

  add(by: CurrentUser, values: RoomValues): Promise<string> {
    return this.repository.transaction((tx) => this.addIn(tx, by, values))
  }

  async addIn(
    tx: EntityManager,
    by: CurrentUser,
    { code, rent, electricity, water }: RoomValues,
  ): Promise<string> {
    const { propertyId } = by
    const roomId = await this.refuseTaken(this.repository.insert(tx, { propertyId, code, rent }))
    const reading = { propertyId, roomId, kind: 'initial' as const, readOn: today(), electricity, water }
    await this.meters.record(tx, reading)
    await this.audit.record(tx, by, 'room.add', roomId)
    return roomId
  }

  async change(
    by: CurrentUser,
    id: string,
    { code, rent, electricity, water }: Pick<RoomValues, 'code' | 'rent'> & Partial<RoomValues>,
  ): Promise<void> {
    await this.repository.transaction(async (tx) => {
      await this.lock(tx, by.propertyId, id)
      await this.refuseTaken(this.repository.update(tx, by.propertyId, id, { code, rent }))
      if (electricity !== undefined && water !== undefined)
        await this.meters.correctInitial(tx, by.propertyId, id, { electricity, water })
      await this.audit.record(tx, by, 'room.change', id)
    })
  }

  /** For a room that was added by mistake. One that was ever let stays, because its bills need it. */
  async remove(by: CurrentUser, id: string): Promise<void> {
    const { propertyId } = by
    try {
      await this.repository.transaction(async (tx) => {
        await this.lock(tx, propertyId, id)
        await this.meters.removeInitial(tx, propertyId, id)
        await this.repository.remove(tx, propertyId, id)
        await this.audit.record(tx, by, 'room.remove', id)
      })
    } catch (error) {
      if (isReferenced(error)) throw new ConflictException({ code: 'room_used' })
      throw error
    }
  }

  private async refuseTaken<T>(saving: Promise<T>): Promise<T> {
    try {
      return await saving
    } catch (error) {
      if (isDuplicate(error, 'rooms_property_code_key')) throw new ConflictException({ code: 'room_taken' })
      throw error
    }
  }
}
