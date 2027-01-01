import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm'
import { Lease } from './lease.entity'
import { User } from './user.entity'

/** What somebody has typed for a month so far. It counts only when the bill is made. */
@Entity('reading_drafts')
@Check('reading_drafts_month_check', 'EXTRACT(day FROM month) = 1')
@Check(
  'reading_drafts_values_check',
  'electricity >= 0 AND water >= 0 AND electricity_used >= 0 AND water_used >= 0',
)
export class ReadingDraft {
  @PrimaryColumn('uuid', { name: 'lease_id', primaryKeyConstraintName: 'reading_drafts_pkey' })
  leaseId: string

  /** The first day of the month. */
  @PrimaryColumn('date', { primaryKeyConstraintName: 'reading_drafts_pkey' })
  month: string

  @Column('uuid', { name: 'property_id' })
  propertyId: string

  @Column('integer', { nullable: true })
  electricity: number | null

  @Column('integer', { nullable: true })
  water: number | null

  @Column('boolean', { name: 'electricity_replaced', default: false })
  electricityReplaced: boolean

  @Column('boolean', { name: 'water_replaced', default: false })
  waterReplaced: boolean

  @Column('integer', { name: 'electricity_used', nullable: true })
  electricityUsed: number | null

  @Column('integer', { name: 'water_used', nullable: true })
  waterUsed: number | null

  /** Goes up with each change, so that two phones do not overwrite each other. */
  @Column('integer', { default: 1 })
  revision: number

  @Column('uuid', { name: 'updated_by' })
  updatedBy: string

  @Column('timestamptz', { name: 'updated_at', default: () => 'now()' })
  updatedAt: Date

  @ManyToOne(() => Lease)
  @JoinColumn([
    {
      name: 'property_id',
      referencedColumnName: 'propertyId',
      foreignKeyConstraintName: 'reading_drafts_lease_fkey',
    },
    { name: 'lease_id', referencedColumnName: 'id', foreignKeyConstraintName: 'reading_drafts_lease_fkey' },
  ])
  lease?: Lease

  @ManyToOne(() => User)
  @JoinColumn({ name: 'updated_by', foreignKeyConstraintName: 'reading_drafts_user_fkey' })
  user?: User
}
