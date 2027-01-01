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
import { Room } from './room.entity'

export type ReadingKind = 'initial' | 'move_in' | 'move_out' | 'monthly'

/** What both meters of a room showed on a day. */
@Entity('meter_readings')
@Index('meter_readings_room_read_idx', ['propertyId', 'roomId', 'readOn', 'createdAt'])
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

  @Column('text')
  kind: ReadingKind

  @Column('date', { name: 'read_on' })
  readOn: string

  @Column('integer')
  electricity: number

  @Column('integer')
  water: number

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
}
