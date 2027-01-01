import { Injectable } from '@nestjs/common'
import { DataSource, type EntityManager, In, IsNull } from 'typeorm'
import { Invoice } from '../../database/entities/invoice.entity'
import { InvoiceLine } from '../../database/entities/invoice-line.entity'
import type { Line } from '../billing/bill'

export type NewInvoice = Pick<
  Invoice,
  'propertyId' | 'leaseId' | 'roomCode' | 'month' | 'dueOn' | 'total' | 'readingId'
> &
  Partial<Pick<Invoice, 'replacesId'>>

@Injectable()
export class InvoicesRepository {
  constructor(private readonly db: DataSource) {}

  transaction<T>(work: (tx: EntityManager) => Promise<T>): Promise<T> {
    return this.db.transaction(work)
  }

  /** The bills that count, of one month. */
  ofMonth(propertyId: string, month: string): Promise<Invoice[]> {
    return this.db.getRepository(Invoice).find({
      where: { propertyId, month, voidedAt: IsNull() },
      relations: { lease: { tenant: true } },
    })
  }

  /** The bills that count, of every month, with their lines. */
  ofLeases(propertyId: string, leaseIds: string[], tx: EntityManager = this.db.manager): Promise<Invoice[]> {
    return tx.find(Invoice, {
      where: { propertyId, leaseId: In(leaseIds), voidedAt: IsNull() },
      relations: { lines: true },
      order: { month: 'ASC' },
    })
  }

  find(propertyId: string, id: string, tx: EntityManager = this.db.manager): Promise<Invoice | null> {
    return tx.findOne(Invoice, {
      where: { propertyId, id },
      relations: { lines: true, lease: { tenant: true } },
      order: { lines: { position: 'ASC' } },
    })
  }

  findReplacement(propertyId: string, id: string): Promise<Invoice | null> {
    return this.db.getRepository(Invoice).findOneBy({ propertyId, replacesId: id })
  }

  async lastMonth(propertyId: string): Promise<string | null> {
    const last = await this.db.getRepository(Invoice).findOne({
      where: { propertyId, voidedAt: IsNull() },
      order: { month: 'DESC' },
    })
    return last?.month ?? null
  }

  async insert(tx: EntityManager, invoice: NewInvoice, lines: Line[]): Promise<string> {
    const { identifiers } = await tx.insert(Invoice, invoice)
    const invoiceId = identifiers[0]?.id
    const { propertyId } = invoice
    await tx.insert(
      InvoiceLine,
      lines.map((line, position) => ({ ...line, propertyId, invoiceId, position })),
    )
    return invoiceId
  }

  async markVoid(tx: EntityManager, id: string): Promise<void> {
    await tx.update(Invoice, id, { voidedAt: new Date(), readingId: null })
  }
}
