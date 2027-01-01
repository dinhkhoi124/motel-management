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
import { Property } from './property.entity'

/** How a message addresses the tenant. */
export const ADDRESSES = ['con', 'em', 'bạn', 'anh', 'chị'] as const

@Entity('tenants')
@Unique('tenants_property_id_key', ['propertyId', 'id'])
@Check('tenants_phone_check', "phone ~ '^0[0-9]{9}$'")
@Check('tenants_address_check', "address IN ('con', 'em', 'bạn', 'anh', 'chị')")
@Check(
  'tenants_id_number_check',
  'num_nonnulls(id_number_encrypted, id_number_last4, id_number_consent_at) IN (0, 3)',
)
export class Tenant {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'tenants_pkey' })
  id: string

  @Column('uuid', { name: 'property_id' })
  propertyId: string

  @Column('text')
  name: string

  @Column('text')
  phone: string

  @Column('text')
  address: (typeof ADDRESSES)[number]

  /** See id-number.ts. Left out of every query that does not ask for it. */
  @Column('bytea', { name: 'id_number_encrypted', nullable: true, select: false })
  idNumberEncrypted: Buffer | null

  @Column('text', { name: 'id_number_last4', nullable: true })
  idNumberLast4: string | null

  @Column('timestamptz', { name: 'id_number_consent_at', nullable: true })
  idNumberConsentAt: Date | null

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date

  @ManyToOne(() => Property)
  @JoinColumn({ name: 'property_id', foreignKeyConstraintName: 'tenants_property_fkey' })
  property?: Property
}
