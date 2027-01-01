import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm'
import { PropertyMember } from './property-member.entity'

/** One signed-in device. Only the hash of its token is stored. */
@Entity('sessions')
@Unique('sessions_token_hash_key', ['tokenHash'])
@Index('sessions_user_idx', ['userId'])
export class Session {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'sessions_pkey' })
  id: string

  @Column('text', { name: 'token_hash' })
  tokenHash: string

  @Column('uuid', { name: 'property_id' })
  propertyId: string

  @Column('uuid', { name: 'user_id' })
  userId: string

  @Column('text')
  device: string

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date

  @Column('timestamptz', { name: 'last_used_at', default: () => 'now()' })
  lastUsedAt: Date

  @ManyToOne(() => PropertyMember, { onDelete: 'CASCADE' })
  @JoinColumn([
    {
      name: 'property_id',
      referencedColumnName: 'propertyId',
      foreignKeyConstraintName: 'sessions_member_fkey',
    },
    { name: 'user_id', referencedColumnName: 'userId', foreignKeyConstraintName: 'sessions_member_fkey' },
  ])
  member?: PropertyMember
}
