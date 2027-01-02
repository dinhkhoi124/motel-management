import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm'
import { InvoiceLine } from './invoice-line.entity'
import { Lease } from './lease.entity'
import { MeterReading } from './meter-reading.entity'

/**
 * The bill of a lease for a month: the rent of that month, and everything else of the month before. It never
 * changes: a correction voids it and adds another.
 */
@Entity('invoices')
@Unique('invoices_property_id_key', ['propertyId', 'id'])
@Unique('invoices_replaces_key', ['replacesId'])
@Unique('invoices_code_key', ['code'])
@Unique('invoices_token_key', ['token'])
@Index('invoices_lease_month_key', ['leaseId', 'month'], { unique: true, where: '(voided_at IS NULL)' })
@Index('invoices_property_month_idx', ['propertyId', 'month'])
@Check('invoices_month_check', 'EXTRACT(day FROM month) = 1')
@Check('invoices_void_check', '(voided_at IS NULL) = (reading_id IS NOT NULL)')
export class Invoice {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'invoices_pkey' })
  id: string

  @Column('uuid', { name: 'property_id' })
  propertyId: string

  @Column('uuid', { name: 'lease_id' })
  leaseId: string

  @Column('text', { name: 'room_code' })
  roomCode: string

  /** The first day of the month. */
  @Column('date')
  month: string

  @Column('date', { name: 'due_on' })
  dueOn: string

  /** Below zero when a tenant who leaves gets rent back. */
  @Column('integer')
  total: number

  /** Where the next bill starts counting. A voided bill lets go of it. */
  @Column('uuid', { name: 'reading_id', nullable: true })
  readingId: string | null

  @Column('uuid', { name: 'replaces_id', nullable: true })
  replacesId: string | null

  /** What the tenant writes in the transfer. Empty for bills from before this column. */
  @Column('text', { nullable: true })
  code: string | null

  /** Opens the page of the tenant. */
  @Column('text', { nullable: true })
  token: string | null

  @Column('timestamptz', { name: 'sent_at', nullable: true })
  sentAt: Date | null

  @Column('timestamptz', { name: 'voided_at', nullable: true })
  voidedAt: Date | null

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date

  @OneToMany(
    () => InvoiceLine,
    (line) => line.invoice,
  )
  lines?: InvoiceLine[]

  @ManyToOne(() => Lease)
  @JoinColumn([
    {
      name: 'property_id',
      referencedColumnName: 'propertyId',
      foreignKeyConstraintName: 'invoices_lease_fkey',
    },
    { name: 'lease_id', referencedColumnName: 'id', foreignKeyConstraintName: 'invoices_lease_fkey' },
  ])
  lease?: Lease

  @ManyToOne(() => MeterReading)
  @JoinColumn([
    {
      name: 'property_id',
      referencedColumnName: 'propertyId',
      foreignKeyConstraintName: 'invoices_reading_fkey',
    },
    { name: 'reading_id', referencedColumnName: 'id', foreignKeyConstraintName: 'invoices_reading_fkey' },
  ])
  reading?: MeterReading

  @ManyToOne(() => Invoice)
  @JoinColumn([
    {
      name: 'property_id',
      referencedColumnName: 'propertyId',
      foreignKeyConstraintName: 'invoices_replaces_fkey',
    },
    { name: 'replaces_id', referencedColumnName: 'id', foreignKeyConstraintName: 'invoices_replaces_fkey' },
  ])
  replaces?: Invoice
}
