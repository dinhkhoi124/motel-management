import { Injectable } from '@nestjs/common'
import { DataSource, type EntityManager, In } from 'typeorm'
import { Payment } from '../../database/entities/payment.entity'

export type NewPayment = Pick<Payment, 'propertyId' | 'invoiceId' | 'amount' | 'method' | 'paidOn'> &
  Partial<Pick<Payment, 'id' | 'reversesId' | 'transactionId' | 'createdBy'>>

@Injectable()
export class PaymentsRepository {
  constructor(private readonly db: DataSource) {}

  ofInvoices(propertyId: string, invoiceIds: string[], tx?: EntityManager): Promise<Payment[]> {
    return (tx ?? this.db.manager).find(Payment, {
      where: { propertyId, invoiceId: In(invoiceIds) },
      order: { createdAt: 'ASC' },
    })
  }

  find(tx: EntityManager, propertyId: string, id: string): Promise<Payment | null> {
    return tx.findOneBy(Payment, { propertyId, id })
  }

  async insert(tx: EntityManager, payment: NewPayment): Promise<void> {
    await tx.insert(Payment, payment)
  }
}
