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
import { Lease } from './lease.entity'
import { User } from './user.entity'

/** How the deposit was settled when a tenant left. */
@Entity('move_outs')
@Index('move_outs_lease_key', ['leaseId'], { unique: true, where: '(undone_at IS NULL)' })
@Check('move_outs_amount_check', 'deposit >= 0 AND credit >= 0')
export class MoveOut {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'move_outs_pkey' })
  id: string

  @Column('uuid', { name: 'property_id' })
  propertyId: string

  @Column('uuid', { name: 'lease_id' })
  leaseId: string

  @Column('integer')
  deposit: number

  /** What the tenant had paid too much. */
  @Column('integer')
  credit: number

  /** Given back to the tenant, or still owed when it is below zero. */
  @Column('integer')
  balance: number

  @Column('uuid', { name: 'created_by' })
  createdBy: string

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date

  @Column('timestamptz', { name: 'undone_at', nullable: true })
  undoneAt: Date | null

  @ManyToOne(() => Lease)
  @JoinColumn([
    {
      name: 'property_id',
      referencedColumnName: 'propertyId',
      foreignKeyConstraintName: 'move_outs_lease_fkey',
    },
    { name: 'lease_id', referencedColumnName: 'id', foreignKeyConstraintName: 'move_outs_lease_fkey' },
  ])
  lease?: Lease

  @ManyToOne(() => User)
  @JoinColumn({ name: 'created_by', foreignKeyConstraintName: 'move_outs_user_fkey' })
  user?: User
}
