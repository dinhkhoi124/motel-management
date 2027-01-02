import { randomBytes } from 'node:crypto'
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import type { EntityManager } from 'typeorm'
import type { Invoice } from '../../database/entities/invoice.entity'
import { addDays, addMonths, firstDay, today } from '../../dates'
import { fieldProblem } from '../../http/field-problem'
import { dateText, dong } from '../../texts'
import { AuditService } from '../audit/audit.service'
import type { CurrentUser } from '../auth/current-user'
import { type Bill, line, totalUp } from '../billing/bill'
import { MetersService } from '../meters/meters.service'
import { PaymentsService } from '../payments/payments.service'
import { byCode, RoomsService } from '../rooms/rooms.service'
import { fillMessage } from '../settings/message'
import { SettingsService } from '../settings/settings.service'
import { newCode } from './code'
import { InvoicesRepository } from './invoices.repository'

/** Bills are paid until the 5th. One that is made later, such as for a new tenant, gets as many days. */
const DAYS_TO_PAY = 5

@Injectable()
export class InvoicesService {
  constructor(
    private readonly repository: InvoicesRepository,
    private readonly rooms: RoomsService,
    private readonly meters: MetersService,
    private readonly payments: PaymentsService,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
  ) {}

  async list(propertyId: string, month: string) {
    return this.summaries(propertyId, await this.repository.ofMonth(propertyId, `${month}-01`))
  }

  /** What the tenants were charged for the electricity of a month, which is on the bills of the next one. */
  electricity(propertyId: string, month: string): Promise<{ kwh: number; amount: number }> {
    return this.repository.electricity(propertyId, firstDay(addMonths(month, 1)))
  }

  async ofRoom(propertyId: string, roomId: string) {
    return (await this.summaries(propertyId, await this.repository.ofRoom(propertyId, roomId))).reverse()
  }

  /** Every bill that still needs money, whatever its month is. */
  async unpaid(propertyId: string) {
    return this.summaries(propertyId, await this.repository.unpaid(propertyId))
  }

  async get(propertyId: string, id: string) {
    const invoice = await this.find(propertyId, id)
    const replacement = invoice.voidedAt && (await this.repository.findReplacement(propertyId, id))
    const [view] = await this.summaries(propertyId, [invoice])
    if (!view) throw new Error('A bill without a summary')
    const older = invoice.voidedAt ? [] : await this.older(invoice)
    return {
      ...view,
      phone: invoice.lease?.tenant?.phone ?? '',
      code: invoice.code,
      token: invoice.token,
      createdAt: invoice.createdAt,
      voidedAt: invoice.voidedAt,
      replacedBy: replacement?.id ?? null,
      lines: linesOf(invoice),
      older,
      payments: await this.payments.history(propertyId, id),
      message: await this.message(invoice, view.left, older),
    }
  }

  /** What a reminder may say. Without the name, the phone number and the link. */
  async debt(propertyId: string, id: string) {
    const invoice = await this.find(propertyId, id)
    if (invoice.voidedAt) throw new ConflictException({ code: 'invoice_voided' })
    const [view] = await this.summaries(propertyId, [invoice])
    if (!view || view.left === 0) throw new ConflictException({ code: 'nothing_owed' })
    const older = await this.older(invoice)
    const { room, month, dueOn, left } = view
    return { room, month, dueOn, left, older, address: invoice.lease?.tenant?.address ?? 'bạn' }
  }

  /** Nothing in it says who the tenant is, because anyone with the link can open it. */
  async forTenant(token: string) {
    const invoice = await this.repository.findByToken(token)
    if (!invoice) return null
    const { propertyId, code, voidedAt } = invoice
    const isVoid = voidedAt !== null
    const [view] = await this.summaries(propertyId, [invoice])
    if (!view) throw new Error('A bill without a summary')
    const older = isVoid ? [] : await this.older(invoice)
    const { room, month, dueOn, total, paid, left } = view
    const due = left + sumOf(older)
    return { propertyId, code, isVoid, room, month, dueOn, total, paid, due, older, lines: linesOf(invoice) }
  }

  /** Earlier bills of the same tenant that are not paid. They are collected together with this one. */
  async older({ propertyId, leaseId, month }: Invoice, tx?: EntityManager) {
    const unpaid = await this.repository.unpaid(propertyId, leaseId, tx)
    const before = unpaid.filter((one) => one.month < month)
    return (await this.summaries(propertyId, before, tx)).map(({ id, month, left }) => ({ id, month, left }))
  }

  /** The text for the tenant. The web app puts its own address in place of {link}. */
  private async message(
    invoice: Invoice,
    left: number,
    older: { month: string; left: number }[],
  ): Promise<string> {
    const { message } = await this.settings.find(invoice.propertyId)
    const tenant = invoice.lease?.tenant
    const monthOf = (month: string) => String(Number(month.slice(5, 7)))
    const debts = older.map((one) => `${dong(one.left)} còn thiếu tháng ${monthOf(one.month)}`)
    const amount = dong(left + sumOf(older)) + (debts.length > 0 ? ` (gồm ${debts.join(', ')})` : '')
    return fillMessage(message, {
      gọi: tenant?.address ?? '',
      tên: tenant?.name.split(' ').at(-1) ?? '',
      phòng: invoice.roomCode,
      tháng: monthOf(invoice.month),
      tiền: amount,
      hạn: dateText(invoice.dueOn),
      link: '{link}',
    })
  }

  private async summaries(propertyId: string, invoices: Invoice[], tx?: EntityManager) {
    const ids = invoices.map(({ id }) => id)
    const paid = await this.payments.paid(propertyId, ids, tx)
    return invoices
      .map((invoice) => summary(invoice, paid.get(invoice.id) ?? 0))
      .sort((a, b) => byCode({ code: a.room }, { code: b.room }) || (a.month < b.month ? -1 : 1))
  }

  /**
   * What each tenant has paid too much and can use for the next bill: everything above the total of a bill, less
   * what other bills have already taken off.
   */
  async credits(propertyId: string, invoices: Invoice[], tx?: EntityManager): Promise<Map<string, number>> {
    const ids = invoices.map(({ id }) => id)
    const paid = await this.payments.paid(propertyId, ids, tx)
    const credits = new Map<string, number>()
    for (const invoice of invoices) {
      const extra = Math.max(0, (paid.get(invoice.id) ?? 0) - invoice.total)
      credits.set(invoice.leaseId, (credits.get(invoice.leaseId) ?? 0) + extra - creditIn(invoice))
    }
    return credits
  }

  /** The bills that count, the oldest first. */
  ofLeases(propertyId: string, leaseIds: string[], tx?: EntityManager): Promise<Invoice[]> {
    return this.repository.ofLeases(propertyId, leaseIds, tx)
  }

  /** The newest month whose prices are on a bill, such as 2027-01. */
  async lastPricedMonth(propertyId: string): Promise<string | null> {
    const last = await this.repository.lastMeteredMonth(propertyId)
    return last && addMonths(last.slice(0, 7), -1)
  }

  async create(
    tx: EntityManager,
    by: CurrentUser,
    invoice: { leaseId: string; roomCode: string; readingId: string },
    month: string,
    { lines, total }: Bill,
  ): Promise<string> {
    const now = today()
    const usual = addDays(firstDay(month), DAYS_TO_PAY - 1)
    const dueOn = now <= usual ? usual : addDays(now, DAYS_TO_PAY)
    const values = { ...invoice, propertyId: by.propertyId, month: firstDay(month), dueOn, total, ...keys() }
    const id = await this.repository.insert(tx, values, lines)
    await this.audit.record(tx, by, 'invoice.create', id)
    return id
  }

  /** Adds a line to the bill. The old bill stays as it was sent, and a new one takes its place. */
  async adjust(by: CurrentUser, id: string, change: { label: string; amount: number }): Promise<string> {
    return this.withInvoice(by, id, async (tx, invoice) => {
      await this.refusePaid(tx, invoice)
      const credit = (await this.creditOf(tx, invoice)) + creditIn(invoice)
      const { lines, total } = totalUp([...linesOf(invoice), line({ kind: 'other', ...change })], credit)
      if (total < 0 && change.amount < 0) throw fieldProblem('amount', 'above_total')
      const { propertyId, leaseId, roomCode, month, dueOn, readingId } = invoice
      await this.repository.markVoid(tx, id)
      const same = { propertyId, leaseId, roomCode, month, dueOn, readingId }
      const values = { ...same, ...keys(), total, replacesId: id }
      const newId = await this.repository.insert(tx, values, lines)
      await this.audit.record(tx, by, 'invoice.adjust', newId)
      return newId
    })
  }

  /** Takes the bill back, so that its meter numbers can be corrected. */
  async void(by: CurrentUser, id: string): Promise<void> {
    await this.withInvoice(by, id, (tx, invoice) => this.voidIn(tx, by, invoice))
  }

  async voidIn(tx: EntityManager, by: CurrentUser, invoice: Invoice): Promise<void> {
    await this.refusePaid(tx, invoice)
    const all = await this.repository.ofLeases(by.propertyId, [invoice.leaseId], tx)
    // The next bill counts on from the numbers of this one.
    if (all.some(({ month }) => month > invoice.month)) throw new ConflictException({ code: 'later_billed' })
    await this.repository.markVoid(tx, invoice.id)
    if (invoice.readingId) await this.meters.reopen(tx, by, invoice.readingId, invoice.month.slice(0, 7))
    await this.audit.record(tx, by, 'invoice.void', invoice.id)
  }

  /**
   * Returns what was owed before, the oldest first, and what the tenant had paid too much. `returned` is the part of
   * it that no debt has used up.
   */
  async payFromDeposit(tx: EntityManager, by: CurrentUser, leaseId: string, deposit: number) {
    const { propertyId, userId } = by
    const unpaid = await this.summaries(propertyId, await this.repository.unpaid(propertyId, leaseId, tx), tx)
    const bills = await this.repository.ofLeases(propertyId, [leaseId], tx)
    const credit = (await this.credits(propertyId, bills, tx)).get(leaseId) ?? 0
    const pay = (invoiceId: string, amount: number, method: 'deposit' | 'offset') =>
      this.payments.add(tx, { propertyId, invoiceId, amount, method, paidOn: today(), createdBy: userId })
    // Rent that goes back pays debts first. Taking it from the last bill keeps the sum of the money the same.
    const last = bills.at(-1)
    let refund = Math.min(credit, Math.max(0, -(last?.total ?? 0)))
    let rest = deposit
    let moved = 0
    for (const { id, left } of unpaid) {
      const offset = Math.min(refund, left)
      if (offset > 0) await pay(id, offset, 'offset')
      refund -= offset
      moved += offset
      const amount = Math.min(rest, left - offset)
      if (amount > 0) await pay(id, amount, 'deposit')
      rest -= amount
    }
    if (last && moved > 0) await pay(last.id, -moved, 'offset')
    return { unpaid, credit, returned: credit - moved }
  }

  /** Gives back what a tenant paid too much after they left. `amount` is not more than their credit. */
  async refund(tx: EntityManager, by: CurrentUser, leaseId: string, amount: number): Promise<void> {
    const { propertyId, userId } = by
    const bills = await this.repository.ofLeases(propertyId, [leaseId], tx)
    const ids = bills.map(({ id }) => id)
    const paid = await this.payments.paid(propertyId, ids, tx)
    const moved = await this.payments.paid(propertyId, ids, tx, 'offset')
    let rest = amount
    for (const { id, total } of bills.reverse()) {
      // A total below zero was settled with the deposit and older debts. Only money that arrived goes back here.
      const received = (paid.get(id) ?? 0) - (total < 0 ? (moved.get(id) ?? 0) : total)
      const extra = Math.min(received, rest)
      if (extra <= 0) continue
      const payment = { propertyId, invoiceId: id, amount: -extra, method: 'refund' as const }
      await this.payments.add(tx, { ...payment, paidOn: today(), createdBy: userId })
      await this.audit.record(tx, by, 'payment.refund', id)
      rest -= extra
    }
    if (rest > 0) throw new Error(`Lease ${leaseId} has less credit than it gets back`)
  }

  /** Takes back what a move-out did. Its bills end with its reading, or were made in the same moment. */
  async undoMoveOut(
    tx: EntityManager,
    by: CurrentUser,
    leaseId: string,
    { readingId, madeAt }: { readingId: string; madeAt: Date },
  ): Promise<void> {
    const bills = await this.repository.ofLeases(by.propertyId, [leaseId], tx)
    const ids = bills.map(({ id }) => id)
    await this.payments.undoMoveOut(tx, by.propertyId, ids, by.userId)
    const isMine = (bill: Invoice) =>
      bill.readingId === readingId || bill.createdAt.getTime() === madeAt.getTime()
    for (const bill of bills.filter(isMine).reverse()) await this.voidIn(tx, by, bill)
  }

  async markSent(by: CurrentUser, id: string): Promise<void> {
    await this.withInvoice(by, id, async (tx) => {
      await this.repository.markSent(tx, id)
      await this.audit.record(tx, by, 'invoice.sent', id)
    })
  }

  /** `paymentId` comes from the web app, so that a second try after a lost answer counts once. */
  async payCash(
    by: CurrentUser,
    id: string,
    { paymentId, amount }: { paymentId: string; amount: number },
  ): Promise<void> {
    await this.withInvoice(by, id, async (tx, invoice) => {
      const { propertyId, userId } = by
      if (await this.payments.exists(tx, propertyId, paymentId)) return
      const paid = (await this.payments.paid(propertyId, [id], tx)).get(id) ?? 0
      if (amount > invoice.total - paid) throw fieldProblem('amount', 'above_left')
      const payment = { id: paymentId, invoiceId: id, amount, method: 'cash' as const, paidOn: today() }
      await this.payments.add(tx, { ...payment, propertyId, createdBy: userId })
      await this.audit.record(tx, by, 'payment.cash', id)
    })
  }

  /** Also finds bills that were taken back. Tenants may still have their old code. */
  withCodes(tx: EntityManager, propertyId: string, codes: string[]): Promise<Invoice[]> {
    return this.repository.withCodes(tx, propertyId, codes)
  }

  async findActive(tx: EntityManager, propertyId: string, id: string): Promise<Invoice> {
    const invoice = await this.find(propertyId, id, tx)
    if (invoice.voidedAt) throw new ConflictException({ code: 'invoice_voided' })
    return invoice
  }

  /**
   * Shares a transfer out: the bill itself, then the unpaid ones of the same tenant from the oldest on. What is
   * left stays with the bill, as credit for the next one. Without any bill, the money waits for a person.
   */
  async payTransfer(
    tx: EntityManager,
    { id, propertyId, leaseId, lease }: Invoice,
    {
      amount,
      ...payment
    }: { amount: number; paidOn: string; transactionId: string; createdBy: string | null },
  ): Promise<void> {
    await this.rooms.lock(tx, propertyId, lease?.roomId ?? '')
    const bills = await this.repository.ofLeases(propertyId, [leaseId], tx)
    // The bill may have been replaced since the tenant got its code.
    const target = bills.find((bill) => bill.id === id) ?? bills.at(-1)
    if (!target) return
    const ids = bills.map((bill) => bill.id)
    const paid = await this.payments.paid(propertyId, ids, tx)
    const shares = new Map<string, number>()
    let rest = amount
    for (const bill of [target, ...bills.filter((one) => one !== target)]) {
      const share = Math.min(rest, Math.max(0, bill.total - (paid.get(bill.id) ?? 0)))
      shares.set(bill.id, share)
      rest -= share
    }
    shares.set(target.id, (shares.get(target.id) ?? 0) + rest)
    for (const [invoiceId, share] of shares)
      if (share > 0)
        await this.payments.add(tx, { ...payment, propertyId, invoiceId, amount: share, method: 'transfer' })
  }

  async undoPayment(by: CurrentUser, id: string, paymentId: string): Promise<void> {
    await this.withInvoice(by, id, async (tx, invoice) => {
      const payment = await this.payments.undo(tx, by.propertyId, paymentId, by.userId)
      if (payment.invoiceId !== id) throw new NotFoundException({ code: 'not_found' })
      if (payment.method === 'deposit' || payment.method === 'offset')
        throw new ConflictException({ code: 'deposit_payment' })
      // What went back would otherwise look like a debt of the tenant.
      if (payment.method !== 'refund' && (await this.hasRefund(tx, invoice)))
        throw new ConflictException({ code: 'refunded' })
      // The next bill has already used what was paid too much.
      if ((await this.creditOf(tx, invoice)) < 0) throw new ConflictException({ code: 'credit_used' })
      await this.audit.record(tx, by, 'payment.undo', id)
    })
  }

  private async hasRefund(tx: EntityManager, { propertyId, leaseId }: Invoice): Promise<boolean> {
    const ids = (await this.repository.ofLeases(propertyId, [leaseId], tx)).map(({ id }) => id)
    const refunds = await this.payments.paid(propertyId, ids, tx, 'refund')
    return [...refunds.values()].some((amount) => amount < 0)
  }

  private async creditOf(tx: EntityManager, { propertyId, leaseId }: Invoice): Promise<number> {
    const invoices = await this.repository.ofLeases(propertyId, [leaseId], tx)
    return (await this.credits(propertyId, invoices, tx)).get(leaseId) ?? 0
  }

  /** The money would belong to a bill that no longer counts. */
  private async refusePaid(tx: EntityManager, { propertyId, id }: Invoice): Promise<void> {
    const paid = (await this.payments.paid(propertyId, [id], tx)).get(id)
    if (paid) throw new ConflictException({ code: 'invoice_paid' })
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

export type TenantBill = NonNullable<Awaited<ReturnType<InvoicesService['forTenant']>>>

const summary = (invoice: Invoice, paid: number) => ({
  id: invoice.id,
  room: invoice.roomCode,
  name: invoice.lease?.tenant?.name ?? '',
  month: invoice.month.slice(0, 7),
  dueOn: invoice.dueOn,
  sentAt: invoice.sentAt,
  total: invoice.total,
  paid,
  /** Never below zero. What was paid too much is for the next bill. */
  left: Math.max(0, invoice.total - paid),
})

const sumOf = (bills: { left: number }[]) => bills.reduce((sum, { left }) => sum + left, 0)

const creditIn = ({ lines = [] }: Invoice) => -(lines.find(({ kind }) => kind === 'credit')?.amount ?? 0)

/** The token has 128 random bits, so nobody can guess the page of a tenant. */
const keys = () => ({ code: newCode(), token: randomBytes(16).toString('base64url') })

const linesOf = ({ lines = [] }: Invoice) =>
  lines.map(({ kind, label, from, to, quantity, outOf, unitPrice, amount }) =>
    line({ kind, label, from, to, quantity, outOf, unitPrice, amount }),
  )
