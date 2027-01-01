import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm'
import { Property } from './property.entity'
import { User } from './user.entity'

export const EXPENSE_CATEGORIES = [
  'repair',
  'electricity',
  'water',
  'internet',
  'trash',
  'tax',
  'other',
] as const

/** Money that the house cost. A wrong one is crossed out and never deleted. */
@Entity('expenses')
@Index('expenses_property_month_idx', ['propertyId', 'month'])
@Check('expenses_month_check', 'EXTRACT(day FROM month) = 1')
@Check(
  'expenses_category_check',
  "category IN ('repair', 'electricity', 'water', 'internet', 'trash', 'tax', 'other')",
)
@Check('expenses_amount_check', 'amount > 0')
@Check('expenses_kwh_check', "kwh IS NULL OR (kwh > 0 AND category = 'electricity')")
export class Expense {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'expenses_pkey' })
  id: string

  @Column('uuid', { name: 'property_id' })
  propertyId: string

  /** The first day of the month it belongs to, which may be earlier than the day of payment. */
  @Column('date')
  month: string

  @Column('date', { name: 'spent_on' })
  spentOn: string

  @Column('text')
  category: (typeof EXPENSE_CATEGORIES)[number]

  @Column('integer')
  amount: number

  /** What the electricity company measured, to compare its price with ours. */
  @Column('integer', { nullable: true })
  kwh: number | null

  @Column('text')
  note: string

  @Column('uuid', { name: 'created_by' })
  createdBy: string

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date

  @Column('timestamptz', { name: 'voided_at', nullable: true })
  voidedAt: Date | null

  @ManyToOne(() => Property)
  @JoinColumn({ name: 'property_id', foreignKeyConstraintName: 'expenses_property_fkey' })
  property?: Property

  @ManyToOne(() => User)
  @JoinColumn({ name: 'created_by', foreignKeyConstraintName: 'expenses_user_fkey' })
  user?: User
}
