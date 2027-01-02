import { Injectable } from '@nestjs/common'
import { DataSource, type EntityManager, IsNull } from 'typeorm'
import { MoveOut } from '../../database/entities/move-out.entity'

@Injectable()
export class MoveOutsRepository {
  constructor(private readonly db: DataSource) {}

  transaction<T>(work: (tx: EntityManager) => Promise<T>): Promise<T> {
    return this.db.transaction(work)
  }

  /** Does the work and takes everything back, to see its result. */
  async tryOut<T>(work: (tx: EntityManager) => Promise<T>): Promise<T> {
    const runner = this.db.createQueryRunner()
    try {
      await runner.startTransaction()
      return await work(runner.manager)
    } finally {
      try {
        if (runner.isTransactionActive) await runner.rollbackTransaction()
      } finally {
        await runner.release()
      }
    }
  }

  async insert(
    tx: EntityManager,
    values: Pick<MoveOut, 'propertyId' | 'leaseId' | 'deposit' | 'credit' | 'balance' | 'createdBy'>,
  ): Promise<void> {
    await tx.insert(MoveOut, values)
  }

  /** Returns null when there is nothing to undo. */
  async markUndone(tx: EntityManager, propertyId: string, leaseId: string): Promise<MoveOut | null> {
    const moveOut = await tx.findOneBy(MoveOut, { propertyId, leaseId, undoneAt: IsNull() })
    if (moveOut) await tx.update(MoveOut, moveOut.id, { undoneAt: new Date() })
    return moveOut
  }

  /** Everybody who has left, or one of them. */
  all(propertyId: string, leaseId?: string, tx: EntityManager = this.db.manager): Promise<MoveOut[]> {
    return tx.find(MoveOut, {
      where: { propertyId, undoneAt: IsNull(), ...(leaseId && { leaseId }) },
      relations: { lease: { tenant: true, room: true } },
      order: { createdAt: 'DESC' },
    })
  }

  lastOfRoom(propertyId: string, roomId: string): Promise<MoveOut | null> {
    return this.db.getRepository(MoveOut).findOne({
      where: { propertyId, undoneAt: IsNull(), lease: { roomId } },
      relations: { lease: { tenant: true } },
      order: { createdAt: 'DESC' },
    })
  }
}
