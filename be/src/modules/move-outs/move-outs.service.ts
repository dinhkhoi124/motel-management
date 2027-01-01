import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import type { EntityManager } from 'typeorm'
import { lastDay } from '../../dates'
import type { CurrentUser } from '../auth/current-user'
import { BillingService } from '../billing/billing.service'
import { InvoicesService } from '../invoices/invoices.service'
import { LeasesService } from '../leases/leases.service'
import { MetersService } from '../meters/meters.service'
import { MoveOutsRepository } from './move-outs.repository'
import type { MoveOutBody } from './move-outs.schema'

/** Shown to the tenant on the last bill. */
const DAMAGE = 'Hư hỏng'

@Injectable()
export class MoveOutsService {
  constructor(
    private readonly repository: MoveOutsRepository,
    private readonly leases: LeasesService,
    private readonly meters: MetersService,
    private readonly billing: BillingService,
    private readonly invoices: InvoicesService,
  ) {}

  /** What would happen. It runs the real thing and takes it back, so that both always agree. */
  preview(by: CurrentUser, leaseId: string, values: MoveOutBody) {
    return this.repository.tryOut((tx) => this.settle(tx, by, leaseId, values))
  }

  async confirm(
    by: CurrentUser,
    leaseId: string,
    { balance, ...values }: MoveOutBody & { balance: number },
  ): Promise<void> {
    await this.repository.transaction(async (tx) => {
      const result = await this.settle(tx, by, leaseId, values)
      // Somebody paid, or a price changed, since the person looked.
      if (result.balance !== balance) throw new ConflictException({ code: 'settlement_changed' })
      const { deposit, credit } = result
      const ids = { propertyId: by.propertyId, leaseId, createdBy: by.userId }
      await this.repository.insert(tx, { ...ids, deposit, credit, balance })
    })
  }

  /** For a wrong date or number. The tenant lives there again, and nothing was paid by the deposit. */
  async undo(by: CurrentUser, leaseId: string): Promise<void> {
    const { propertyId } = by
    await this.repository.transaction(async (tx) => {
      const { roomId } = await this.leases.lockEnded(tx, propertyId, leaseId)
      if (!(await this.repository.markUndone(tx, propertyId, leaseId)))
        throw new NotFoundException({ code: 'not_found' })
      const reading = await this.meters.lastMoveOut(tx, { propertyId, roomId, leaseId })
      await this.invoices.undoMoveOut(tx, by, leaseId, reading.id)
      await this.meters.remove(tx, reading.id)
      await this.leases.reopen(tx, by, leaseId)
    })
  }

  /** The last tenant who left the room. */
  async ofRoom(propertyId: string, roomId: string) {
    const last = await this.repository.lastOfRoom(propertyId, roomId)
    if (!last) return { moveOut: null }
    const { leaseId, deposit, credit, balance, lease } = last
    const { endedOn, tenant } = lease ?? {}
    return { moveOut: { leaseId, name: tenant?.name ?? '', endedOn, deposit, credit, balance } }
  }

  /** Ends the lease, makes the bills that are missing and pays them from the deposit. */
  private async settle(tx: EntityManager, by: CurrentUser, leaseId: string, { damage, ...end }: MoveOutBody) {
    const { propertyId } = by
    const lease = await this.leases.lockRunning(tx, propertyId, leaseId)
    const month = end.endedOn.slice(0, 7)
    const before = await this.invoices.ofLeases(propertyId, [leaseId], tx)
    const last = before.at(-1)
    if (last && last.month.slice(0, 7) > month) throw new ConflictException({ code: 'later_billed' })
    if (last?.month.slice(0, 7) === month) {
      const readings = await this.meters.ofLeases(propertyId, [leaseId], tx)
      const billed = readings.find(({ id }) => id === last.readingId)
      const isComplete =
        end.endedOn === lastDay(month) &&
        billed?.electricity === end.electricity &&
        billed.water === end.water &&
        damage === 0
      // The bill charges for the whole month, so a new one takes its place.
      if (!isComplete) await this.invoices.voidIn(tx, by, last)
    }
    await this.leases.endIn(tx, by, lease, end)
    const extra = damage === 0 ? null : { label: DAMAGE, amount: damage }
    const bills = await this.billing.billUntil(tx, by, leaseId, month, extra)
    const { unpaid, credit } = await this.invoices.payFromDeposit(tx, by, leaseId, lease.deposit)
    const isNew = ({ id }: { id: string }) => bills.some((bill) => bill.id === id)
    return {
      deposit: lease.deposit,
      credit,
      debts: unpaid.filter((one) => !isNew(one)).map(({ month, left }) => ({ month, left })),
      bills: bills.map(({ month, total, lines }) => ({ month, total, lines })),
      balance: lease.deposit + credit - unpaid.reduce((sum, { left }) => sum + left, 0),
    }
  }
}
