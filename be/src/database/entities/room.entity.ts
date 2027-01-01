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

@Entity('rooms')
@Unique('rooms_property_code_key', ['propertyId', 'code'])
@Unique('rooms_property_id_key', ['propertyId', 'id'])
@Check('rooms_rent_check', 'rent >= 0')
export class Room {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'rooms_pkey' })
  id: string

  @Column('uuid', { name: 'property_id' })
  propertyId: string

  /** What the family calls the room, such as 101. */
  @Column('text')
  code: string

  /** The rent in VND offered to the next tenant. A running lease has its own. */
  @Column('integer')
  rent: number

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date

  @ManyToOne(() => Property)
  @JoinColumn({ name: 'property_id', foreignKeyConstraintName: 'rooms_property_fkey' })
  property?: Property
}
