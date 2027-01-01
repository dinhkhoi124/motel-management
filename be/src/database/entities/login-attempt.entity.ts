import { Column, Entity, PrimaryColumn } from 'typeorm'

/** Counts sign-in attempts. The key is a hash, so the table shows no phone number or address. */
@Entity('login_attempts')
export class LoginAttempt {
  @PrimaryColumn('text', { primaryKeyConstraintName: 'login_attempts_pkey' })
  key: string

  @Column('integer')
  attempts: number

  @Column('timestamptz', { name: 'expires_at' })
  expiresAt: Date
}
