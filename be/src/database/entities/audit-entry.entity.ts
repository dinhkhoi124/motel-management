import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm'
import { Property } from './property.entity'
import { User } from './user.entity'

/** Who did what, and to which row. Holds no names, numbers or amounts: those are in the row itself. */
@Entity('audit_log')
@Index('audit_log_property_created_idx', ['propertyId', 'createdAt'])
export class AuditEntry {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'audit_log_pkey' })
  id: string

  @Column('uuid', { name: 'property_id' })
  propertyId: string

  /** Empty when the app did it by itself. */
  @Column('uuid', { name: 'user_id', nullable: true })
  userId: string | null

  @Column('text')
  action: string

  @Column('uuid', { name: 'subject_id', nullable: true })
  subjectId: string | null

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date

  @ManyToOne(() => Property)
  @JoinColumn({ name: 'property_id', foreignKeyConstraintName: 'audit_log_property_fkey' })
  property?: Property

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id', foreignKeyConstraintName: 'audit_log_user_fkey' })
  user?: User
}
