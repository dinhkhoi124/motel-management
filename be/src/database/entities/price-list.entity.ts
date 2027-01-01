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

/** The prices from a month on, until the next list. All in VND. */
@Entity('price_lists')
@Unique('price_lists_property_start_key', ['propertyId', 'startsOn'])
@Check('price_lists_start_check', 'EXTRACT(day FROM starts_on) = 1')
@Check('price_lists_amount_check', 'electricity >= 0 AND water >= 0 AND trash >= 0 AND internet >= 0')
export class PriceList {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'price_lists_pkey' })
  id: string

  @Column('uuid', { name: 'property_id' })
  propertyId: string

  /** The first day of the month. */
  @Column('date', { name: 'starts_on' })
  startsOn: string

  /** For each kWh. */
  @Column('integer')
  electricity: number

  /** For each cubic metre. */
  @Column('integer')
  water: number

  /** For each room and month. */
  @Column('integer')
  trash: number

  /** For each room and month. */
  @Column('integer')
  internet: number

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date

  @ManyToOne(() => Property)
  @JoinColumn({ name: 'property_id', foreignKeyConstraintName: 'price_lists_property_fkey' })
  property?: Property
}
