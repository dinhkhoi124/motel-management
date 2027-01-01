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
import { Lease } from './lease.entity'
import { Room } from './room.entity'

export type ReadingKind = 'initial' | 'move_in' | 'move_out' | 'monthly'

/** What both meters of a room showed on a day. */
@Entity('meter_readings')
@Index('meter_readings_room_read_idx', ['propertyId', 'roomId', 'readOn', 'createdAt'])
@Unique('meter_readings_property_id_key', ['propertyId', 'id'])
@Check('meter_readings_used_check', 'electricity_used >= 0 AND water_used >= 0')
@Check('meter_readings_kind_check', "kind IN ('initial', 'move_in', 'move_out', 'monthly')")
@Check('meter_readings_electricity_check', 'electricity >= 0')
@Check('meter_readings_water_check', 'water >= 0')
export class MeterReading {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'meter_readings_pkey' })
  id: string

  @Column('uuid', { name: 'property_id' })
  propertyId: string

  @Column('uuid', { name: 'room_id' })
  roomId: string

  /** Whose consumption it ends or starts. Empty for the first reading of a room. */
  @Column('uuid', { name: 'lease_id', nullable: true })
  leaseId: string | null

  @Column('text')
  kind: ReadingKind

  @Column('date', { name: 'read_on' })
  readOn: string

  @Column('integer')
  electricity: number

  @Column('integer')
  water: number

  /** What was used since the last reading, when the meter was replaced in between. */
  @Column('integer', { name: 'electricity_used', nullable: true })
  electricityUsed: number | null

  @Column('integer', { name: 'water_used', nullable: true })
  waterUsed: number | null

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date

  @ManyToOne(() => Room)
  @JoinColumn([
    {
      name: 'property_id',
      referencedColumnName: 'propertyId',
      foreignKeyConstraintName: 'meter_readings_room_fkey',
    },
    { name: 'room_id', referencedColumnName: 'id', foreignKeyConstraintName: 'meter_readings_room_fkey' },
  ])
  room?: Room

  @ManyToOne(() => Lease)
  @JoinColumn([
    {
      name: 'property_id',
      referencedColumnName: 'propertyId',
      foreignKeyConstraintName: 'meter_readings_lease_fkey',
    },
    { name: 'lease_id', referencedColumnName: 'id', foreignKeyConstraintName: 'meter_readings_lease_fkey' },
  ])
  lease?: Lease
}
