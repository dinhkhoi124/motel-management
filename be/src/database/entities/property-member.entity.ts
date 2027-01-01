import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm'
import { Property } from './property.entity'
import { User } from './user.entity'

/** An owner does the monthly work. The support person also manages the accounts. */
export type Role = 'owner' | 'support'

@Entity('property_members')
@Check('property_members_role_check', `role IN ('owner', 'support')`)
export class PropertyMember {
  @PrimaryColumn('uuid', { name: 'property_id', primaryKeyConstraintName: 'property_members_pkey' })
  propertyId: string

  @PrimaryColumn('uuid', { name: 'user_id', primaryKeyConstraintName: 'property_members_pkey' })
  userId: string

  @Column('text')
  role: Role

  @ManyToOne(() => Property)
  @JoinColumn({ name: 'property_id', foreignKeyConstraintName: 'property_members_property_fkey' })
  property?: Property

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'property_members_user_fkey' })
  user?: User
}
