import { Check, Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm'

@Entity('users')
@Unique('users_phone_key', ['phone'])
@Check('users_phone_check', `phone ~ '^0[0-9]{9}$'`)
export class User {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'users_pkey' })
  id: string

  @Column('text')
  phone: string

  @Column('text')
  name: string

  @Column('text', { name: 'password_hash' })
  passwordHash: string

  /** True while the password is the temporary one that the support person read out. */
  @Column('boolean', { name: 'must_change_password', default: true })
  mustChangePassword: boolean

  @Column('timestamptz', { name: 'disabled_at', nullable: true })
  disabledAt: Date | null

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date
}
