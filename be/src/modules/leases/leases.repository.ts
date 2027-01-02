import { Injectable } from '@nestjs/common'
import { DataSource, type EntityManager, IsNull, Not } from 'typeorm'
import { Lease } from '../../database/entities/lease.entity'
import { LeaseCharge } from '../../database/entities/lease-charge.entity'
import { LeaseTerm } from '../../database/entities/lease-term.entity'

export type LeaseWithTerms = Lease & { terms: LeaseTerm[]; charges: LeaseCharge[] }

@Injectable()
export class LeasesRepository {
  constructor(private readonly db: DataSource) {}

  transaction<T>(work: (tx: EntityManager) => Promise<T>): Promise<T> {
    return this.db.transaction(work)
  }

  /** Leases that have not ended, with their terms in order. */
  async running(propertyId: string, id?: string, tx: EntityManager = this.db.manager) {
    const leases = await tx
      .createQueryBuilder(Lease, 'lease')
      .innerJoinAndSelect('lease.tenant', 'tenant')
      .leftJoinAndMapMany('lease.terms', LeaseTerm, 'term', 'term.leaseId = lease.id')
      .leftJoinAndMapMany('lease.charges', LeaseCharge, 'charge', 'charge.leaseId = lease.id')
      .where('lease.propertyId = :propertyId AND lease.endedOn IS NULL', { propertyId })
      .andWhere(id ? 'lease.id = :id' : 'TRUE', { id })
      .orderBy('term.startsOn')
      .addOrderBy('charge.createdAt')
      .getMany()
    return leases as LeaseWithTerms[]
  }

  async during(propertyId: string, from: string, to: string, tx: EntityManager = this.db.manager) {
    const leases = await tx
      .createQueryBuilder(Lease, 'lease')
      .innerJoinAndSelect('lease.tenant', 'tenant')
      .innerJoinAndSelect('lease.room', 'room')
      .leftJoinAndMapMany('lease.terms', LeaseTerm, 'term', 'term.leaseId = lease.id')
      .leftJoinAndMapMany('lease.charges', LeaseCharge, 'charge', 'charge.leaseId = lease.id')
      .where('lease.propertyId = :propertyId AND lease.startedOn <= :to', { propertyId, to })
      .andWhere('(lease.endedOn IS NULL OR lease.endedOn >= :from)', { from })
      .orderBy('term.startsOn')
      .addOrderBy('charge.createdAt')
      .getMany()
    return leases as LeaseWithTerms[]
  }

  findEnded(tx: EntityManager, propertyId: string, id: string): Promise<Lease | null> {
    return tx.findOneBy(Lease, { propertyId, id, endedOn: Not(IsNull()) })
  }

  async lastEnd(tx: EntityManager, propertyId: string, roomId: string): Promise<string | null> {
    const last = await tx.findOne(Lease, {
      where: { propertyId, roomId, endedOn: Not(IsNull()) },
      order: { endedOn: 'DESC' },
    })
    return last?.endedOn ?? null
  }

  /** Tenants of all properties whose last lease ended at least that many months before the day. */
  async goneFor(tx: EntityManager, months: number, day: string): Promise<string[]> {
    const rows: { id: string }[] = await tx.query(
      `SELECT tenant_id AS id FROM leases GROUP BY tenant_id
       HAVING bool_and(ended_on IS NOT NULL) AND max(ended_on) <= $2::date - make_interval(months => $1)`,
      [months, day],
    )
    return rows.map(({ id }) => id)
  }

  async insert(
    tx: EntityManager,
    lease: Pick<Lease, 'propertyId' | 'roomId' | 'tenantId' | 'startedOn' | 'deposit' | 'occupants'>,
  ): Promise<string> {
    const { identifiers } = await tx.insert(Lease, lease)
    return identifiers[0]?.id
  }

  async update(
    tx: EntityManager,
    propertyId: string,
    id: string,
    values: Partial<Pick<Lease, 'startedOn' | 'endedOn' | 'deposit' | 'occupants'>>,
  ): Promise<void> {
    await tx.update(Lease, { propertyId, id }, values)
  }

  async insertTerm(
    tx: EntityManager,
    term: Pick<LeaseTerm, 'propertyId' | 'leaseId' | 'startsOn' | 'endsOn' | 'rent'>,
  ): Promise<void> {
    await tx.insert(LeaseTerm, term)
  }

  async updateTerm(
    tx: EntityManager,
    id: string,
    values: Partial<Pick<LeaseTerm, 'startsOn' | 'endsOn' | 'rent'>>,
  ): Promise<void> {
    await tx.update(LeaseTerm, id, values)
  }

  async insertCharge(
    tx: EntityManager,
    charge: Pick<LeaseCharge, 'propertyId' | 'leaseId' | 'label' | 'amount'>,
  ): Promise<string> {
    return (await tx.insert(LeaseCharge, charge)).identifiers[0]?.id
  }

  /** Returns false when it is gone already. */
  async deleteCharge(tx: EntityManager, propertyId: string, leaseId: string, id: string): Promise<boolean> {
    return (await tx.delete(LeaseCharge, { propertyId, leaseId, id })).affected === 1
  }
}
