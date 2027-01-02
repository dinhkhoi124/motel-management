import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import type { EntityManager } from 'typeorm'
import type { Invoice } from '../../database/entities/invoice.entity'
import type { MeterReading } from '../../database/entities/meter-reading.entity'
import type { ReadingDraft } from '../../database/entities/reading-draft.entity'
import { addMonths, firstDay, lastDay } from '../../dates'
import { fieldProblem } from '../../http/field-problem'
import type { CurrentUser } from '../auth/current-user'
import { InvoicesService } from '../invoices/invoices.service'
import { LeasesService, type LeaseWithTerms } from '../leases/leases.service'
import { type DraftValues, draftView, MetersService } from '../meters/meters.service'
import { PricesService, type PriceValues } from '../prices/prices.service'
import { byCode, RoomsService } from '../rooms/rooms.service'
import { type Bill, calculateBill, line, rentLine, totalUp } from './bill'
import { BillingRepository } from './billing.repository'
import { type HighUsage, highUsage } from './usage'

type Kind = HighUsage['kind']
type Numbers = Pick<MeterReading, 'electricity' | 'water' | 'electricityUsed' | 'waterUsed'>

@Injectable()
export class BillingService {
  constructor(
    private readonly repository: BillingRepository,
    private readonly leases: LeasesService,
    private readonly rooms: RoomsService,
    private readonly meters: MetersService,
    private readonly prices: PricesService,
    private readonly invoices: InvoicesService,
  ) {}

  /** Everybody who has to pay for the month, with what is known so far and what they would owe. */
  async month(propertyId: string, month: string) {
    const prices = await this.pricesFor(propertyId, month)
    const rows = await this.rows(propertyId, month, prices)
    return { hasPrices: prices !== null, rows: rows.map(({ view }) => view) }
  }

  async saveReading(
    by: CurrentUser,
    month: string,
    leaseId: string,
    values: DraftValues & { revision: number },
  ) {
    const { propertyId } = by
    const prices = await this.pricesFor(propertyId, month)
    const find = async (tx?: EntityManager) =>
      (await this.rows(propertyId, month, prices, tx)).find(({ view }) => view.leaseId === leaseId)?.view ??
      missing()
    const { roomId } = await find()
    return this.repository.transaction(async (tx) => {
      await this.rooms.lock(tx, propertyId, roomId)
      const row = await find(tx)
      if (row.invoice || row.isLocked) throw new ConflictException({ code: 'already_billed' })
      if (row.isNew) throw new ConflictException({ code: 'nothing_used' })
      if (row.leftOn) throw new ConflictException({ code: 'moved_out' })
      await this.meters.saveDraft(tx, by, leaseId, month, values)
      return find(tx)
    })
  }

  /**
   * Makes the bills that the person has just checked. `total` is what they saw. If a number changed since then,
   * nothing is made and they look again. Bills that exist already are left alone, so a second press is harmless.
   */
  async createInvoices(
    by: CurrentUser,
    month: string,
    bills: { leaseId: string; total: number }[],
  ): Promise<number> {
    const { propertyId } = by
    const prices = await this.pricesFor(propertyId, month)
    const before = new Map((await this.rows(propertyId, month, prices)).map((row) => [row.view.leaseId, row]))
    const roomIds = new Set(bills.map(({ leaseId }) => before.get(leaseId)?.view.roomId ?? missing()))
    return this.repository.transaction(async (tx) => {
      // Always in the same order, so that two phones cannot wait for each other.
      for (const roomId of [...roomIds].sort()) await this.rooms.lock(tx, propertyId, roomId)
      const rows = new Map((await this.rows(propertyId, month, prices, tx)).map((r) => [r.view.leaseId, r]))
      let created = 0
      for (const { leaseId, total } of bills) {
        const { view, to, readingId } = rows.get(leaseId) ?? missing()
        if (view.invoice) continue
        if (!view.bill || !to || view.bill.total !== total)
          throw new ConflictException({ code: 'bills_changed' })
        const stay = { propertyId, roomId: view.roomId, leaseId }
        const invoice = {
          leaseId,
          roomCode: view.room,
          readingId: readingId ?? (await this.meters.finish(tx, stay, month, to)),
        }
        await this.invoices.create(tx, by, invoice, month, view.bill)
        created++
      }
      return created
    })
  }

  /** Every bill that is missing until the month after the tenant left. `extra` goes on the last one. */
  async billUntil(
    tx: EntityManager,
    by: CurrentUser,
    leaseId: string,
    until: string,
    extra: { label: string; amount: number } | null,
  ): Promise<({ id: string; month: string } & Bill)[]> {
    const { propertyId } = by
    const find = async (month: string) => {
      const prices = await this.pricesFor(propertyId, month)
      const rows = await this.rows(propertyId, month, prices, tx)
      return { prices, row: rows.find(({ view }) => view.leaseId === leaseId) }
    }
    const made: ({ id: string; month: string } & Bill)[] = []
    const last = (await find(until)).row?.view
    for (let month = last?.unbilled ?? until; last && month <= until; month = addMonths(month, 1)) {
      const { prices, row } = await find(month)
      if (!row || row.view.invoice) continue
      if (!prices && !row.view.isNew) throw new ConflictException({ code: 'no_prices' })
      const { view, readingId, credit } = row
      if (!view.bill || !readingId) throw new ConflictException({ code: 'later_billed' })
      const bill =
        extra && month === until
          ? totalUp([...view.bill.lines, line({ kind: 'other', ...extra })], credit)
          : view.bill
      const invoice = { leaseId, roomCode: view.room, readingId }
      made.push({ id: await this.invoices.create(tx, by, invoice, month, bill), month, ...bill })
    }
    if (extra && made.at(-1)?.month !== until) throw fieldProblem('damage', 'no_last_bill')
    return made
  }

  /** A bill holds what was used in the month before. */
  private pricesFor(propertyId: string, month: string): Promise<PriceValues | null> {
    return this.prices.forMonth(propertyId, addMonths(month, -1))
  }

  private async rows(
    propertyId: string,
    month: string,
    prices: PriceValues | null,
    tx?: EntityManager,
  ): Promise<Row[]> {
    const leases = await this.leases.during(propertyId, firstDay(addMonths(month, -1)), lastDay(month), tx)
    const ids = leases.map(({ id }) => id)
    const readings = await this.meters.ofLeases(propertyId, ids, tx)
    const drafts = await this.meters.drafts(propertyId, month, tx)
    const invoices = await this.invoices.ofLeases(propertyId, ids, tx)
    const credits = await this.invoices.credits(propertyId, invoices, tx)
    return leases
      .flatMap(
        (lease) =>
          rowOf({
            lease,
            month,
            prices,
            readings: readings.filter(({ leaseId }) => leaseId === lease.id),
            draft: drafts.find(({ leaseId }) => leaseId === lease.id),
            invoices: invoices.filter(({ leaseId }) => leaseId === lease.id),
            credit: credits.get(lease.id) ?? 0,
          }) ?? [],
      )
      .sort((a, b) => byCode({ code: a.view.room }, { code: b.view.room }))
  }
}

type Row = NonNullable<ReturnType<typeof rowOf>>

function rowOf(known: {
  lease: LeaseWithTerms
  month: string
  prices: PriceValues | null
  readings: MeterReading[]
  draft?: ReadingDraft
  /** The oldest first. */
  invoices: Invoice[]
  credit: number
}) {
  const { lease, month, prices, readings, draft, invoices, credit } = known
  const invoice = invoices.find((one) => one.month === firstDay(month))
  const before = invoices.filter((one) => one.month < firstDay(month))
  const moveIn = readings.find(({ kind }) => kind === 'move_in')
  const from = readings.find(({ id }) => id === before.at(-1)?.readingId) ?? moveIn
  if (!from || !moveIn) throw new Error(`Lease ${lease.id} has no first reading`)
  const first = firstMonth(lease.startedOn, moveIn)
  if (month < first && !invoice) return null

  // A new tenant pays the rent when they arrive, and has used nothing yet.
  const isNew = month === first && month === lease.startedOn.slice(0, 7)
  // Somebody who left has given their last numbers already.
  const moveOut = isNew ? moveIn : readings.find(({ kind }) => kind === 'move_out')
  const to = moveOut ? sinceLastBill(moveOut, from) : draft && complete(draft)
  const used = {
    electricity: usedOf('electricity', from, moveOut ?? draft),
    water: usedOf('water', from, moveOut ?? draft),
  }
  const isLocked = invoices.some((one) => one.month > firstDay(month))
  const isRead = prices && to && (used.electricity ?? -1) >= 0 && (used.water ?? -1) >= 0
  const usage = isRead && !isNew ? { prices, charges: lease.charges, from, to } : null
  const { startedOn, endedOn, terms } = lease
  const last = addMonths(month, -1)
  const linesBefore = before.find((one) => one.month === firstDay(last))?.lines
  // The bill from before this app held the rent of a whole month.
  const isTakenOver = month === first && !isNew
  const rentBefore = isTakenOver
    ? rentLine({ month: last, startedOn, endedOn: null, terms }).amount
    : (linesBefore?.find(({ kind }) => kind === 'rent')?.amount ?? 0)
  const input = { month, startedOn, endedOn, terms, usage, rentBefore, credit }
  const usual = (kind: Kind) =>
    before.flatMap(({ lines = [], readingId }) =>
      readingId === moveIn.id ? [] : (lines.find((line) => line.kind === kind)?.quantity ?? 0),
    )
  const high = (['electricity', 'water'] as const).flatMap((kind) => {
    const value = used[kind]
    return value === null ? [] : (highUsage(kind, value, usual(kind)) ?? [])
  })
  return {
    to,
    readingId: moveOut?.id,
    credit,
    view: {
      leaseId: lease.id,
      roomId: lease.roomId,
      room: lease.room?.code ?? '',
      name: lease.tenant?.name ?? '',
      leftOn: lease.endedOn,
      /** The first bill of a new tenant, which needs no numbers. */
      isNew,
      from: { electricity: from.electricity, water: from.water },
      reading: draft && !moveOut ? draftView(draft) : null,
      used,
      high: invoice ? [] : high,
      /** An earlier month that nobody made a bill for, and whose rent would be forgotten. */
      unbilled: invoice ? null : firstGap(first, month, before),
      /** A later month has a bill, so this one cannot be made any more. */
      isLocked,
      bill: !invoice && !isLocked && (usage || isNew) ? calculateBill(input) : null,
      invoice: invoice ? { id: invoice.id, total: invoice.total } : null,
    },
  }
}

/** From this day on, people read the meters for the month that is about to end. */
const READING_DAY = 25

/**
 * Somebody who already lived there when the app took over has paid the bill with their first reading here, which
 * held the rent of the month after it. A new tenant owes from the month they arrive.
 */
function firstMonth(startedOn: string, { readOn }: MeterReading): string {
  const arrived = startedOn.slice(0, 7)
  const read = readOn.slice(0, 7)
  if (read <= arrived) return arrived
  return addMonths(read, Number(readOn.slice(8)) >= READING_DAY ? 2 : 1)
}

function firstGap(first: string, month: string, before: Invoice[]): string | null {
  for (let one = first; one < month; one = addMonths(one, 1))
    if (!before.some((invoice) => invoice.month === firstDay(one))) return one
  return null
}

/** The bill of the month before may already hold everything until the move-out. */
const sinceLastBill = (moveOut: MeterReading, from: MeterReading): Numbers =>
  moveOut.id === from.id ? { ...moveOut, electricityUsed: 0, waterUsed: 0 } : moveOut

/** The numbers of a draft, once nothing is missing. */
function complete(draft: ReadingDraft): Numbers | undefined {
  const { electricity, water } = draft
  const electricityUsed = draft.electricityReplaced ? draft.electricityUsed : null
  const waterUsed = draft.waterReplaced ? draft.waterUsed : null
  if (electricity === null || water === null) return undefined
  if (draft.electricityReplaced && electricityUsed === null) return undefined
  if (draft.waterReplaced && waterUsed === null) return undefined
  return { electricity, water, electricityUsed, waterUsed }
}

/** Below zero when the new number is smaller than the old one. */
function usedOf(kind: Kind, from: MeterReading, to?: MeterReading | ReadingDraft): number | null {
  if (!to) return null
  const replaced = 'revision' in to && to[`${kind}Replaced`]
  if (replaced || to[`${kind}Used`] !== null) return to[`${kind}Used`]
  const value = to[kind]
  return value === null ? null : value - from[kind]
}

function missing(): never {
  throw new NotFoundException({ code: 'not_found' })
}
