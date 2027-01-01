import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import type { EntityManager } from 'typeorm'
import type { Invoice } from '../../database/entities/invoice.entity'
import { addMonths } from '../../dates'
import { fieldProblem } from '../../http/field-problem'
import { AuditService } from '../audit/audit.service'
import type { CurrentUser } from '../auth/current-user'
import { type Bill, line, withRounding } from '../billing/bill'
import { MetersService } from '../meters/meters.service'
import { byCode, RoomsService } from '../rooms/rooms.service'
import { InvoicesRepository } from './invoices.repository'

/** The day of the next month until which a bill is paid. */
const DUE_DAY = '05'

@Injectable()
export class InvoicesService {
  constructor(
    private readonly repository: InvoicesRepository,
    private readonly rooms: RoomsService,
    private readonly meters: MetersService,
    private readonly audit: AuditService,
  ) {}

  async list(propertyId: string, month: string) {
    const invoices = await this.repository.ofMonth(propertyId, `${month}-01`)
    return invoices.map(summary).sort((a, b) => byCode({ code: a.room }, { code: b.room }))
  }

  async get(propertyId: string, id: string) {
    const invoice = await this.find(propertyId, id)
    const replacement = invoice.voidedAt && (await this.repository.findReplacement(propertyId, id))
    return {
      ...summary(invoice),
      dueOn: invoice.dueOn,
      createdAt: invoice.createdAt,
      voidedAt: invoice.voidedAt,
      replacedBy: replacement?.id ?? null,
      lines: linesOf(invoice),
    }
  }

  /** The bills that count, the oldest first. */
  ofLeases(propertyId: string, leaseIds: string[], tx?: EntityManager): Promise<Invoice[]> {
    return this.repository.ofLeases(propertyId, leaseIds, tx)
  }

  /** The newest month with a bill, such as 2027-01. */
  async lastMonth(propertyId: string): Promise<string | null> {
    return (await this.repository.lastMonth(propertyId))?.slice(0, 7) ?? null
  }

  async create(
    tx: EntityManager,
    by: CurrentUser,
    invoice: { leaseId: string; roomCode: string; readingId: string },
    month: string,
    { lines, total }: Bill,
  ): Promise<void> {
    const dueOn = `${addMonths(month, 1)}-${DUE_DAY}`
    const values = { ...invoice, propertyId: by.propertyId, month: `${month}-01`, dueOn, total }
    const id = await this.repository.insert(tx, values, lines)
    await this.audit.record(tx, by, 'invoice.create', id)
  }

  /** Adds a line to the bill. The old bill stays as it was sent, and a new one takes its place. */
  async adjust(by: CurrentUser, id: string, change: { label: string; amount: number }): Promise<string> {
    return this.withInvoice(by, id, async (tx, invoice) => {
      const { lines, total } = withRounding([...linesOf(invoice), line({ kind: 'other', ...change })])
      if (total < 0) throw fieldProblem('amount', 'above_total')
      const { propertyId, leaseId, roomCode, month, dueOn, readingId } = invoice
      await this.repository.markVoid(tx, id)
      const values = { propertyId, leaseId, roomCode, month, dueOn, readingId, total, replacesId: id }
      const newId = await this.repository.insert(tx, values, lines)
      await this.audit.record(tx, by, 'invoice.adjust', newId)
      return newId
    })
  }

  /** Takes the bill back, so that its meter numbers can be corrected. */
  async void(by: CurrentUser, id: string): Promise<void> {
    await this.withInvoice(by, id, async (tx, invoice) => {
      const all = await this.repository.ofLeases(by.propertyId, [invoice.leaseId], tx)
      // The next bill counts on from the numbers of this one.
      if (all.some(({ month }) => month > invoice.month))
        throw new ConflictException({ code: 'later_billed' })
      await this.repository.markVoid(tx, id)
      if (invoice.readingId) await this.meters.reopen(tx, by, invoice.readingId, invoice.month.slice(0, 7))
      await this.audit.record(tx, by, 'invoice.void', id)
    })
  }

  /** Two phones that change bills of the same room take turns. */
  private async withInvoice<T>(
    by: CurrentUser,
    id: string,
    work: (tx: EntityManager, invoice: Invoice) => Promise<T>,
  ): Promise<T> {
    const { lease } = await this.find(by.propertyId, id)
    return this.repository.transaction(async (tx) => {
      await this.rooms.lock(tx, by.propertyId, lease?.roomId ?? '')
      const invoice = await this.find(by.propertyId, id, tx)
      if (invoice.voidedAt) throw new ConflictException({ code: 'invoice_voided' })
      return work(tx, invoice)
    })
  }

  private async find(propertyId: string, id: string, tx?: EntityManager): Promise<Invoice> {
    const invoice = await this.repository.find(propertyId, id, tx)
    if (!invoice) throw new NotFoundException({ code: 'not_found' })
    return invoice
  }
}

const summary = ({ id, roomCode, month, total, lease }: Invoice) => ({
  id,
  room: roomCode,
  name: lease?.tenant?.name ?? '',
  month: month.slice(0, 7),
  total,
})

const linesOf = ({ lines = [] }: Invoice) =>
  lines.map(({ kind, label, from, to, quantity, outOf, unitPrice, amount }) =>
    line({ kind, label, from, to, quantity, outOf, unitPrice, amount }),
  )
