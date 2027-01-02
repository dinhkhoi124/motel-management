import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm'
import { BankTransaction } from './bank-transaction.entity'
import { Invoice } from './invoice.entity'
import { User } from './user.entity'

/**
 * Money received for a bill. Never changed or deleted: a second entry below zero takes it back. An offset moves
 * what one bill gives back to another, with two entries that add up to zero. A refund is money that went back to a
 * tenant who had left, and is below zero itself.
 */
@Entity('payments')
@Unique('payments_property_id_key', ['propertyId', 'id'])
@Unique('payments_reverses_key', ['reversesId'])
@Index('payments_invoice_idx', ['invoiceId'])
@Index('payments_transaction_idx', ['transactionId'])
@Check('payments_transaction_check', "transaction_id IS NULL OR method = 'transfer'")
@Check('payments_method_check', "method IN ('cash', 'transfer', 'deposit', 'offset', 'refund')")
@Check(
  'payments_amount_check',
  `amount <> 0 AND CASE method
    WHEN 'offset' THEN true
    WHEN 'refund' THEN (amount < 0) = (reverses_id IS NULL)
    ELSE (amount > 0) = (reverses_id IS NULL)
  END`,
)
export class Payment {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'payments_pkey' })
  id: string

  @Column('uuid', { name: 'property_id' })
  propertyId: string

  @Column('uuid', { name: 'invoice_id' })
  invoiceId: string

  @Column('integer')
  amount: number

  @Column('text')
  method: 'cash' | 'transfer' | 'deposit' | 'offset' | 'refund'

  @Column('date', { name: 'paid_on' })
  paidOn: string

  @Column('uuid', { name: 'reverses_id', nullable: true })
  reversesId: string | null

  @Column('uuid', { name: 'transaction_id', nullable: true })
  transactionId: string | null

  /** Empty when the bank told us. */
  @Column('uuid', { name: 'created_by', nullable: true })
  createdBy: string | null

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date

  @ManyToOne(() => Invoice)
  @JoinColumn([
    {
      name: 'property_id',
      referencedColumnName: 'propertyId',
      foreignKeyConstraintName: 'payments_invoice_fkey',
    },
    { name: 'invoice_id', referencedColumnName: 'id', foreignKeyConstraintName: 'payments_invoice_fkey' },
  ])
  invoice?: Invoice

  @ManyToOne(() => Payment)
  @JoinColumn([
    {
      name: 'property_id',
      referencedColumnName: 'propertyId',
      foreignKeyConstraintName: 'payments_reverses_fkey',
    },
    { name: 'reverses_id', referencedColumnName: 'id', foreignKeyConstraintName: 'payments_reverses_fkey' },
  ])
  reverses?: Payment

  @ManyToOne(() => BankTransaction)
  @JoinColumn([
    {
      name: 'property_id',
      referencedColumnName: 'propertyId',
      foreignKeyConstraintName: 'payments_transaction_fkey',
    },
    {
      name: 'transaction_id',
      referencedColumnName: 'id',
      foreignKeyConstraintName: 'payments_transaction_fkey',
    },
  ])
  transaction?: BankTransaction

  @ManyToOne(() => User)
  @JoinColumn({ name: 'created_by', foreignKeyConstraintName: 'payments_user_fkey' })
  user?: User
}
