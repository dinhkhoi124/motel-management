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

/** An amount that a tenant pays every month, such as parking. Bills keep their own copy of it. */
@Entity('lease_charges')
@Unique('lease_charges_label_key', ['leaseId', 'label'])
@Check('lease_charges_amount_check', 'amount > 0')
export class LeaseCharge {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'lease_charges_pkey' })
  id: string

  @Column('uuid', { name: 'property_id' })
  propertyId: string

  @Column('uuid', { name: 'lease_id' })
  leaseId: string

  @Column('text')
  label: string

  @Column('integer')
  amount: number

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date

  @ManyToOne(() => Lease)
  @JoinColumn([
    {
      name: 'property_id',
      referencedColumnName: 'propertyId',
      foreignKeyConstraintName: 'lease_charges_lease_fkey',
    },
    { name: 'lease_id', referencedColumnName: 'id', foreignKeyConstraintName: 'lease_charges_lease_fkey' },
  ])
  lease?: Lease
}
