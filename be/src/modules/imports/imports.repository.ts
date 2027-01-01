import { Injectable } from '@nestjs/common'
import { DataSource, type EntityManager } from 'typeorm'

@Injectable()
export class ImportsRepository {
  constructor(private readonly db: DataSource) {}

  transaction<T>(work: (tx: EntityManager) => Promise<T>): Promise<T> {
    return this.db.transaction(work)
  }
}
