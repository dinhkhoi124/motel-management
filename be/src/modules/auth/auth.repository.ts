import { Injectable } from '@nestjs/common'
import { DataSource } from 'typeorm'
import { LoginAttempt } from '../../database/entities/login-attempt.entity'

@Injectable()
export class AuthRepository {
  constructor(private readonly db: DataSource) {}

  /**
   * Counts an attempt before the password is checked, in one statement, so that many requests at the
   * same moment cannot get past the limit. Reaching the limit starts the waiting time again.
   */
  async countAttempt(key: string, limit: number, minutes: number): Promise<LoginAttempt> {
    const [row] = await this.db.query(
      `INSERT INTO login_attempts AS a (key, attempts, expires_at)
       VALUES ($1, 1, now() + make_interval(mins => $3))
       ON CONFLICT (key) DO UPDATE SET
         attempts = CASE WHEN a.expires_at <= now() THEN 1 ELSE a.attempts + 1 END,
         expires_at = CASE WHEN a.expires_at <= now() OR a.attempts < $2
           THEN now() + make_interval(mins => $3) ELSE a.expires_at END
       RETURNING key, attempts, expires_at AS "expiresAt"`,
      [key, limit, minutes],
    )
    return row
  }

  async clearAttempts(key: string): Promise<void> {
    await this.db.getRepository(LoginAttempt).delete(key)
  }

  async undoAttempt(key: string): Promise<void> {
    await this.db.getRepository(LoginAttempt).decrement({ key }, 'attempts', 1)
  }

  async deleteExpired(): Promise<void> {
    await this.db.query('DELETE FROM login_attempts WHERE expires_at <= now()')
  }
}
