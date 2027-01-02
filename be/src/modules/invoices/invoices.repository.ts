import { Injectable } from '@nestjs/common'
import { DataSource, type EntityManager, In, IsNull } from 'typeorm'
import { Invoice } from '../../database/entities/invoice.entity'
import { InvoiceLine } from '../../database/entities/invoice-line.entity'
import type { Line } from '../billing/bill'

export type NewInvoice = Pick<
  Invoice,
  'propertyId' | 'leaseId' | 'roomCode' | 'month' | 'dueOn' | 'total' | 'readingId' | 'code' | 'token'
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

  async electricity(propertyId: string, month: string): Promise<{ kwh: number; amount: number }> {
    const sums = await this.db
      .createQueryBuilder(InvoiceLine, 'line')
      .innerJoin('line.invoice', 'invoice')
      .select('COALESCE(SUM(line.quantity), 0)', 'kwh')
      .addSelect('COALESCE(SUM(line.amount), 0)', 'amount')
      .where('invoice.propertyId = :propertyId AND invoice.month = :month', { propertyId, month })
      .andWhere("invoice.voidedAt IS NULL AND line.kind = 'electricity'")
      .getRawOne<{ kwh: string; amount: string }>()
    return { kwh: Number(sums?.kwh), amount: Number(sums?.amount) }
  }

  /** The newest bills that count of whoever lived in the room. */
  ofRoom(propertyId: string, roomId: string): Promise<Invoice[]> {
    return this.db.getRepository(Invoice).find({
      where: { propertyId, voidedAt: IsNull(), lease: { roomId } },
      relations: { lease: { tenant: true } },
      order: { month: 'DESC' },
      take: 12,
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

  /** The bills of every month that are not paid in full, the oldest first. */
  unpaid(propertyId: string, leaseId?: string, tx: EntityManager = this.db.manager): Promise<Invoice[]> {
    const paid =
      'SELECT COALESCE(SUM(payments.amount), 0) FROM payments WHERE payments.invoice_id = invoice.id'
    return tx
      .createQueryBuilder(Invoice, 'invoice')
      .innerJoinAndSelect('invoice.lease', 'lease')
      .innerJoinAndSelect('lease.tenant', 'tenant')
      .where('invoice.propertyId = :propertyId AND invoice.voidedAt IS NULL', { propertyId })
      .andWhere(leaseId ? 'invoice.leaseId = :leaseId' : 'TRUE', { leaseId })
      .andWhere(`invoice.total > (${paid})`)
      .orderBy('invoice.month')
      .getMany()
  }

  async markSent(tx: EntityManager, id: string): Promise<void> {
    await tx.update(Invoice, { id, sentAt: IsNull() }, { sentAt: new Date() })
  }

  find(propertyId: string, id: string, tx: EntityManager = this.db.manager): Promise<Invoice | null> {
    return tx.findOne(Invoice, {
      where: { propertyId, id },
      relations: { lines: true, lease: { tenant: true } },
      order: { lines: { position: 'ASC' } },
    })
  }

  withCodes(tx: EntityManager, propertyId: string, codes: string[]): Promise<Invoice[]> {
    return tx.find(Invoice, { where: { propertyId, code: In(codes) }, relations: { lease: true } })
  }

  findByToken(token: string): Promise<Invoice | null> {
    return this.db.getRepository(Invoice).findOne({
      where: { token },
      relations: { lines: true },
      order: { lines: { position: 'ASC' } },
    })
  }

  findReplacement(propertyId: string, id: string): Promise<Invoice | null> {
    return this.db.getRepository(Invoice).findOneBy({ propertyId, replacesId: id })
  }

  /** Without the first bills of new tenants, which hold the rent only. */
  async lastMeteredMonth(propertyId: string): Promise<string | null> {
    const kind = In(['electricity', 'water', 'trash', 'internet'])
    const last = await this.db.getRepository(Invoice).findOne({
      where: { propertyId, voidedAt: IsNull(), lines: { kind } },
      order: { month: 'DESC' },
    })
    return last?.month ?? null
  }

  async insert(tx: EntityManager, invoice: NewInvoice, lines: Line[]): Promise<string> {
    const { identifiers } = await tx.insert(Invoice, invoice)
    const invoiceId = identifiers[0]?.id
    const { propertyId } = invoice
    if (lines.length === 0) return invoiceId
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
