import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm'
import { Lease } from './lease.entity'

/** A signed period of a lease with its rent. A renewal adds a term, so that old months keep their rent. */
@Entity('lease_terms')
@Unique('lease_terms_lease_start_key', ['leaseId', 'startsOn'])
@Check('lease_terms_end_check', 'ends_on > starts_on')
@Check('lease_terms_rent_check', 'rent >= 0')
export class LeaseTerm {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'lease_terms_pkey' })
  id: string

  @Column('uuid', { name: 'property_id' })
  propertyId: string

  @Column('uuid', { name: 'lease_id' })
  leaseId: string

  @Column('date', { name: 'starts_on' })
  startsOn: string

  @Column('date', { name: 'ends_on' })
  endsOn: string

  @Column('integer')
  rent: number

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date

  @ManyToOne(() => Lease)
  @JoinColumn([
    {
      name: 'property_id',
      referencedColumnName: 'propertyId',
      foreignKeyConstraintName: 'lease_terms_lease_fkey',
    },
    { name: 'lease_id', referencedColumnName: 'id', foreignKeyConstraintName: 'lease_terms_lease_fkey' },
  ])
  lease?: Lease
}
