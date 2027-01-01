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
import { Property } from './property.entity'

/** Money that arrived on the bank account. What no payment covers still waits for a person. */
@Entity('bank_transactions')
@Unique('bank_transactions_property_id_key', ['propertyId', 'id'])
@Unique('bank_transactions_provider_key', ['providerId'])
@Index('bank_transactions_property_received_idx', ['propertyId', 'receivedAt'])
@Check('bank_transactions_amount_check', 'amount > 0')
export class BankTransaction {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'bank_transactions_pkey' })
  id: string

  @Column('uuid', { name: 'property_id' })
  propertyId: string

  /** The ID at SePay. */
  @Column('text', { name: 'provider_id' })
  providerId: string

  @Column('integer')
  amount: number

  /** What the sender wrote, as the bank passes it on. */
  @Column('text')
  content: string

  /** The number of the bank for it. May be empty. */
  @Column('text')
  reference: string

  @Column('timestamptz', { name: 'received_at' })
  receivedAt: Date

  /** Not rent, as a person decided. */
  @Column('timestamptz', { name: 'ignored_at', nullable: true })
  ignoredAt: Date | null

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date

  @ManyToOne(() => Property)
  @JoinColumn({ name: 'property_id', foreignKeyConstraintName: 'bank_transactions_property_fkey' })
  property?: Property
}
