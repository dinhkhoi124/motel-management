import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, Unique } from 'typeorm'
import { Property } from './property.entity'

/** Where tenants pay, and the text that is sent with a bill. */
@Entity('collection_settings')
@Unique('collection_settings_account_key', ['accountNumber'])
@Check('collection_settings_account_check', 'num_nonnulls(bank_bin, account_number, account_name) IN (0, 3)')
export class CollectionSettings {
  @PrimaryColumn('uuid', { name: 'property_id', primaryKeyConstraintName: 'collection_settings_pkey' })
  propertyId: string

  /** The number of the bank in the Napas network. */
  @Column('text', { name: 'bank_bin', nullable: true })
  bankBin: string | null

  @Column('text', { name: 'account_number', nullable: true })
  accountNumber: string | null

  @Column('text', { name: 'account_name', nullable: true })
  accountName: string | null

  /** Empty for the text that comes with the app. */
  @Column('text', { nullable: true })
  message: string | null

  /** The last time that the list of the bank was compared. */
  @Column('timestamptz', { name: 'bank_checked_at', nullable: true })
  bankCheckedAt: Date | null

  @Column('timestamptz', { name: 'updated_at', default: () => 'now()' })
  updatedAt: Date

  @ManyToOne(() => Property)
  @JoinColumn({ name: 'property_id', foreignKeyConstraintName: 'collection_settings_property_fkey' })
  property?: Property
}
