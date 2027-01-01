import { Injectable } from '@nestjs/common'
import type { EntityManager } from 'typeorm'
import { AuditEntry } from '../../database/entities/audit-entry.entity'

@Injectable()
export class AuditRepository {
  async save(
    tx: EntityManager,
    entry: Pick<AuditEntry, 'propertyId' | 'userId' | 'action' | 'subjectId'>,
  ): Promise<void> {
    await tx.insert(AuditEntry, entry)
  }
}
