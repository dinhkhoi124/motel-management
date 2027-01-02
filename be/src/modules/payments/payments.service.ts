import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import type { EntityManager } from 'typeorm'
import type { Payment } from '../../database/entities/payment.entity'
import { today } from '../../dates'
import { type NewPayment, PaymentsRepository } from './payments.repository'

@Injectable()
export class PaymentsService {
  constructor(private readonly repository: PaymentsRepository) {}

  /** What was received for each bill, less what was taken back. With `only`, what came in this way. */
  async paid(
    propertyId: string,
    invoiceIds: string[],
    tx?: EntityManager,
    only?: Payment['method'],
  ): Promise<Map<string, number>> {
    const sums = new Map(invoiceIds.map((id) => [id, 0]))
    for (const { invoiceId, amount, method } of await this.repository.ofInvoices(propertyId, invoiceIds, tx))
      if (!only || method === only) sums.set(invoiceId, (sums.get(invoiceId) ?? 0) + amount)
    return sums
  }

  /** What was received for one bill, the newest first, and whether it was taken back. */
  async history(propertyId: string, invoiceId: string) {
    const payments = await this.repository.ofInvoices(propertyId, [invoiceId])
    const undone = new Set(payments.map(({ reversesId }) => reversesId))
    return payments
      .filter(({ reversesId }) => !reversesId)
      .map(({ id, amount, method, paidOn }) => ({ id, amount, method, paidOn, isUndone: undone.has(id) }))
      .reverse()
  }

  async exists(tx: EntityManager, propertyId: string, id: string): Promise<boolean> {
    return (await this.repository.find(tx, propertyId, id)) !== null
  }

  async add(tx: EntityManager, payment: NewPayment): Promise<void> {
    await this.repository.insert(tx, payment)
  }

  /** What a move-out paid belongs to the tenant again. */
  async undoMoveOut(tx: EntityManager, propertyId: string, invoiceIds: string[], userId: string) {
    const payments = await this.repository.ofInvoices(propertyId, invoiceIds, tx)
    const undone = new Set(payments.map(({ reversesId }) => reversesId))
    for (const { id, method, reversesId } of payments)
      if ((method === 'deposit' || method === 'offset') && !reversesId && !undone.has(id))
        await this.undo(tx, propertyId, id, userId)
  }

  async undo(tx: EntityManager, propertyId: string, id: string, userId: string): Promise<Payment> {
    const payment = await this.repository.find(tx, propertyId, id)
    if (!payment || payment.reversesId) throw new NotFoundException({ code: 'not_found' })
    const all = await this.repository.ofInvoices(propertyId, [payment.invoiceId], tx)
    if (all.some(({ reversesId }) => reversesId === id))
      throw new ConflictException({ code: 'payment_undone' })
    await this.repository.insert(tx, {
      propertyId,
      invoiceId: payment.invoiceId,
      amount: -payment.amount,
      method: payment.method,
      paidOn: today(),
      // The money of a transfer waits for another bill again.
      transactionId: payment.transactionId,
      reversesId: id,
      createdBy: userId,
    })
    return payment
  }
}
