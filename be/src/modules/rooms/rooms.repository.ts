import { Injectable } from '@nestjs/common'
import { DataSource, type EntityManager } from 'typeorm'
import { Room } from '../../database/entities/room.entity'

@Injectable()
export class RoomsRepository {
  constructor(private readonly db: DataSource) {}

  transaction<T>(work: (tx: EntityManager) => Promise<T>): Promise<T> {
    return this.db.transaction(work)
  }

  list(propertyId: string): Promise<Room[]> {
    return this.db.getRepository(Room).findBy({ propertyId })
  }

  find(propertyId: string, id: string): Promise<Room | null> {
    return this.db.getRepository(Room).findOneBy({ propertyId, id })
  }

  lock(tx: EntityManager, propertyId: string, id: string): Promise<Room | null> {
    return tx.findOne(Room, { where: { propertyId, id }, lock: { mode: 'pessimistic_write' } })
  }

  async insert(tx: EntityManager, room: Pick<Room, 'propertyId' | 'code' | 'rent'>): Promise<string> {
    const { identifiers } = await tx.insert(Room, room)
    return identifiers[0]?.id
  }

  async remove(tx: EntityManager, propertyId: string, id: string): Promise<void> {
    await tx.delete(Room, { propertyId, id })
  }

  async update(
    tx: EntityManager,
    propertyId: string,
    id: string,
    values: Pick<Room, 'code' | 'rent'>,
  ): Promise<void> {
    await tx.update(Room, { propertyId, id }, values)
  }
}
