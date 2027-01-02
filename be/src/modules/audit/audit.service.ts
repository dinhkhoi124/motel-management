import { Injectable } from '@nestjs/common'
import type { EntityManager } from 'typeorm'
import type { CurrentUser } from '../auth/current-user'
import { AuditRepository } from './audit.repository'

export type AuditAction =
  | 'expense.add'
  | 'expense.void'
  | 'invoice.adjust'
  | 'invoice.create'
  | 'invoice.sent'
  | 'invoice.void'
  | 'lease.add'
  | 'lease.change'
  | 'lease.end'
  | 'lease.renew'
  | 'lease.charge_add'
  | 'lease.charge_remove'
  | 'lease.reopen'
  | 'residence.export'
  | 'payment.cash'
  | 'payment.refund'
  | 'payment.undo'
  | 'prices.save'
  | 'room.add'
  | 'room.change'
  | 'room.remove'
  | 'settings.account'
  | 'settings.message'
  | 'transaction.assign'
  | 'transaction.ignore'
  | 'transaction.restore'
  | 'tenant.forget_id_number'
  | 'user.add'
  | 'user.disable'
  | 'user.enable'
  | 'user.reset_password'
  | 'user.sign_out'

@Injectable()
export class AuditService {
  constructor(private readonly repository: AuditRepository) {}

  /** In the transaction of the change, so that neither exists without the other. */
  async record(
    tx: EntityManager,
    by: Pick<CurrentUser, 'propertyId'> & { userId: string | null },
    action: AuditAction,
    subjectId: string | null,
  ): Promise<void> {
    await this.repository.save(tx, { propertyId: by.propertyId, userId: by.userId, action, subjectId })
  }
}
