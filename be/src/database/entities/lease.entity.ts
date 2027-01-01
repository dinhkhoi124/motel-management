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
import { Room } from './room.entity'
import { Tenant } from './tenant.entity'

/** One stay of a tenant in a room. It runs until somebody records the day they left. */
@Entity('leases')
@Unique('leases_property_id_key', ['propertyId', 'id'])
@Index('leases_running_room_key', ['roomId'], { unique: true, where: '(ended_on IS NULL)' })
@Check('leases_end_check', 'ended_on >= started_on')
@Check('leases_deposit_check', 'deposit >= 0')
@Check('leases_occupants_check', 'occupants > 0')
export class Lease {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'leases_pkey' })
  id: string

  @Column('uuid', { name: 'property_id' })
  propertyId: string

  @Column('uuid', { name: 'room_id' })
  roomId: string

  @Column('uuid', { name: 'tenant_id' })
  tenantId: string

  @Column('date', { name: 'started_on' })
  startedOn: string

  @Column('date', { name: 'ended_on', nullable: true })
  endedOn: string | null

  @Column('integer')
  deposit: number

  @Column('integer')
  occupants: number

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date

  @ManyToOne(() => Room)
  @JoinColumn([
    { name: 'property_id', referencedColumnName: 'propertyId', foreignKeyConstraintName: 'leases_room_fkey' },
    { name: 'room_id', referencedColumnName: 'id', foreignKeyConstraintName: 'leases_room_fkey' },
  ])
  room?: Room

  @ManyToOne(() => Tenant)
  @JoinColumn([
    {
      name: 'property_id',
      referencedColumnName: 'propertyId',
      foreignKeyConstraintName: 'leases_tenant_fkey',
    },
    { name: 'tenant_id', referencedColumnName: 'id', foreignKeyConstraintName: 'leases_tenant_fkey' },
  ])
  tenant?: Tenant
}
