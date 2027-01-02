import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import type { EntityManager } from 'typeorm'
import type { Lease } from '../../database/entities/lease.entity'
import type { LeaseTerm } from '../../database/entities/lease-term.entity'
import { isDuplicate } from '../../database/errors'
import { dayAfter, today } from '../../dates'
import { fieldProblem } from '../../http/field-problem'
import { AuditService } from '../audit/audit.service'
import { AuthService } from '../auth/auth.service'
import type { CurrentUser } from '../auth/current-user'
import { MetersService, type MoveOutNumbers } from '../meters/meters.service'
import { byCode, RoomsService } from '../rooms/rooms.service'
import { TenantsService, type TenantValues } from '../tenants/tenants.service'
import { LeasesRepository, type LeaseWithTerms } from './leases.repository'

export interface Reading {
  readOn: string
  electricity: number
  water: number
}

export interface LeaseValues extends TenantValues {
  occupants: number
  startedOn: string
  endsOn: string
  rent: number
  deposit: number
}

export type { LeaseWithTerms }

/** How long the ID number of a tenant is kept after they left. */
const MONTHS_TO_KEEP_ID = 12

@Injectable()
export class LeasesService {
  constructor(
    private readonly repository: LeasesRepository,
    private readonly rooms: RoomsService,
    private readonly tenants: TenantsService,
    private readonly meters: MetersService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
  ) {}

  /** Every running lease of the property. */
  async list(propertyId: string) {
    const leases = await this.repository.running(propertyId)
    return leases.map((lease) => {
      const { first, last } = ends(lease)
      const now = lease.terms.findLast(({ startsOn }) => startsOn <= today()) ?? first
      return {
        id: lease.id,
        roomId: lease.roomId,
        name: lease.tenant?.name,
        phone: lease.tenant?.phone,
        address: lease.tenant?.address,
        idNumberLast4: lease.tenant?.idNumberLast4,
        occupants: lease.occupants,
        deposit: lease.deposit,
        startedOn: lease.startedOn,
        endsOn: last.endsOn,
        rent: now.rent,
        // A renewal that has not begun yet may have another rent.
        nextRent: last.rent === now.rent ? null : { from: last.startsOn, rent: last.rent },
        charges: lease.charges.map(({ id, label, amount }) => ({ id, label, amount })),
      }
    })
  }

  /** Everybody who rents now with the full ID number, to register them with the police. */
  async residence(by: CurrentUser, password: string) {
    await this.auth.confirmPassword(by, password)
    const { propertyId } = by
    return this.repository.transaction(async (tx) => {
      const leases = await this.repository.running(propertyId, undefined, tx)
      const idNumbers = await this.tenants.idNumbers(
        tx,
        propertyId,
        leases.map(({ tenantId }) => tenantId),
      )
      const codes = new Map((await this.rooms.list(propertyId)).map(({ id, code }) => [id, code]))
      await this.audit.record(tx, by, 'residence.export', null)
      return leases
        .map((lease) => ({
          code: codes.get(lease.roomId) ?? '',
          name: lease.tenant?.name,
          idNumber: idNumbers.get(lease.tenantId) ?? null,
          phone: lease.tenant?.phone,
          occupants: lease.occupants,
          startedOn: lease.startedOn,
          endsOn: ends(lease).last.endsOn,
        }))
        .sort(byCode)
    })
  }

  /** Everybody who lived there on one of the days, with their room, tenant and terms. */
  during(propertyId: string, from: string, to: string, tx?: EntityManager): Promise<LeaseWithTerms[]> {
    return this.repository.during(propertyId, from, to, tx)
  }

  async add(by: CurrentUser, roomId: string, values: LeaseValues & Reading): Promise<string> {
    return this.repository.transaction((tx) => this.addIn(tx, by, roomId, values))
  }

  async addIn(
    tx: EntityManager,
    by: CurrentUser,
    roomId: string,
    { readOn, electricity, water, ...values }: LeaseValues & Reading,
  ): Promise<string> {
    const { propertyId } = by
    await this.rooms.lock(tx, propertyId, roomId)
    await this.checkDates(tx, propertyId, roomId, values)
    const tenantId = await this.tenants.add(tx, propertyId, values)
    const { startedOn, endsOn, rent, deposit, occupants } = values
    try {
      const lease = { propertyId, roomId, tenantId, startedOn, deposit, occupants }
      const leaseId = await this.repository.insert(tx, lease)
      await this.repository.insertTerm(tx, { propertyId, leaseId, startsOn: startedOn, endsOn, rent })
      await this.meters.moveIn(tx, { propertyId, roomId, leaseId }, { readOn, electricity, water })
      await this.audit.record(tx, by, 'lease.add', leaseId)
      return leaseId
    } catch (error) {
      if (isDuplicate(error, 'leases_running_room_key'))
        throw new ConflictException({ code: 'room_occupied' })
      throw error
    }
  }

  /** Corrects what was typed. The rent and the end belong to the newest term. */
  async change(by: CurrentUser, id: string, values: LeaseValues, reading?: Reading): Promise<void> {
    await this.withLease(by, id, async (tx, lease) => {
      const { first, last } = ends(lease)
      const { startedOn, endsOn, rent, deposit, occupants } = values
      await this.checkDates(tx, by.propertyId, lease.roomId, values)
      if (first !== last && startedOn >= first.endsOn) throw fieldProblem('startedOn', 'after_end')
      if (endsOn <= last.startsOn && first !== last) throw fieldProblem('endsOn', 'before_start')
      await this.tenants.change(tx, by.propertyId, lease.tenantId, values)
      await this.repository.update(tx, by.propertyId, id, { startedOn, deposit, occupants })
      if (first !== last) await this.repository.updateTerm(tx, first.id, { startsOn: startedOn })
      await this.repository.updateTerm(tx, last.id, {
        endsOn,
        rent,
        ...(first === last && { startsOn: startedOn }),
      })
      if (reading) await this.meters.correctMoveIn(tx, by.propertyId, lease.roomId, reading)
      await this.audit.record(tx, by, 'lease.change', id)
    })
  }

  /** The new term starts the day after the old one, also when the renewal is signed late. */
  async renew(by: CurrentUser, id: string, values: { endsOn: string; rent: number }): Promise<void> {
    await this.withLease(by, id, async (tx, lease) => {
      const startsOn = dayAfter(ends(lease).last.endsOn)
      // Also stops a second renewal from another phone with the same date.
      if (values.endsOn <= startsOn) throw fieldProblem('endsOn', 'before_last_end')
      await this.repository.insertTerm(tx, {
        propertyId: by.propertyId,
        leaseId: id,
        startsOn,
        ...values,
      })
      await this.audit.record(tx, by, 'lease.renew', id)
    })
  }

  /** What the tenant pays every month besides the prices for everybody. It counts from the next bill on. */
  async addCharge(by: CurrentUser, id: string, values: { label: string; amount: number }): Promise<string> {
    return this.repository.transaction(async (tx) => {
      await this.lockRunning(tx, by.propertyId, id)
      try {
        const charge = { propertyId: by.propertyId, leaseId: id, ...values }
        const chargeId = await this.repository.insertCharge(tx, charge)
        await this.audit.record(tx, by, 'lease.charge_add', id)
        return chargeId
      } catch (error) {
        if (isDuplicate(error, 'lease_charges_label_key')) throw fieldProblem('label', 'charge_repeated')
        throw error
      }
    })
  }

  async removeCharge(by: CurrentUser, id: string, chargeId: string): Promise<void> {
    await this.withLease(by, id, async (tx) => {
      if (!(await this.repository.deleteCharge(tx, by.propertyId, id, chargeId)))
        throw new NotFoundException({ code: 'not_found' })
      await this.audit.record(tx, by, 'lease.charge_remove', id)
    })
  }

  /** Nobody asks the family for the ID number of somebody who left long ago. */
  async forgetIdNumbers(): Promise<void> {
    await this.repository.transaction(async (tx) => {
      await this.tenants.forgetIdNumbers(tx, await this.repository.goneFor(tx, MONTHS_TO_KEEP_ID, today()))
    })
  }

  /** Part of a move-out, which also makes the last bill. */
  async endIn(
    tx: EntityManager,
    by: CurrentUser,
    { id, roomId, startedOn }: LeaseWithTerms,
    { endedOn, ...numbers }: { endedOn: string } & MoveOutNumbers,
  ): Promise<void> {
    if (endedOn > today()) throw fieldProblem('endedOn', 'in_future')
    if (endedOn < startedOn) throw fieldProblem('endedOn', 'before_start')
    const stay = { propertyId: by.propertyId, roomId, leaseId: id }
    await this.meters.moveOut(tx, stay, { readOn: endedOn, ...numbers })
    await this.repository.update(tx, by.propertyId, id, { endedOn })
    await this.audit.record(tx, by, 'lease.end', id)
  }

  async reopen(tx: EntityManager, by: CurrentUser, id: string): Promise<void> {
    await this.repository.update(tx, by.propertyId, id, { endedOn: null })
    await this.audit.record(tx, by, 'lease.reopen', id)
  }

  /** The lease, once nobody else can change its room. */
  async lockRunning(tx: EntityManager, propertyId: string, id: string): Promise<LeaseWithTerms> {
    const { roomId } = await this.findRunning(propertyId, id, tx)
    await this.rooms.lock(tx, propertyId, roomId)
    // Read again, because the other phone may have been first.
    return this.findRunning(propertyId, id, tx)
  }

  async lockEnded(tx: EntityManager, propertyId: string, id: string): Promise<Lease> {
    const lease = await this.repository.findEnded(tx, propertyId, id)
    if (!lease) throw new NotFoundException({ code: 'not_found' })
    await this.rooms.lock(tx, propertyId, lease.roomId)
    return lease
  }

  /** Two phones that change the same room take turns. */
  private async withLease(
    by: CurrentUser,
    id: string,
    work: (tx: EntityManager, lease: LeaseWithTerms) => Promise<void>,
  ): Promise<void> {
    await this.repository.transaction(async (tx) => work(tx, await this.lockRunning(tx, by.propertyId, id)))
  }

  private async findRunning(propertyId: string, id: string, tx: EntityManager): Promise<LeaseWithTerms> {
    const [lease] = await this.repository.running(propertyId, id, tx)
    if (!lease) throw new NotFoundException({ code: 'not_found' })
    return lease
  }

  private async checkDates(
    tx: EntityManager,
    propertyId: string,
    roomId: string,
    { startedOn, endsOn }: Pick<LeaseValues, 'startedOn' | 'endsOn'>,
  ): Promise<void> {
    if (endsOn <= startedOn) throw fieldProblem('endsOn', 'before_start')
    const lastEnd = await this.repository.lastEnd(tx, propertyId, roomId)
    if (lastEnd && startedOn < lastEnd) throw fieldProblem('startedOn', 'before_last_tenant')
  }
}

function ends({ terms }: LeaseWithTerms): { first: LeaseTerm; last: LeaseTerm } {
  const first = terms[0]
  const last = terms.at(-1)
  if (!first || !last) throw new Error('A lease without terms')
  return { first, last }
}
