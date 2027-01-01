import { Injectable } from '@nestjs/common'
import { DataSource, Not } from 'typeorm'
import { LoginAttempt } from '../../database/entities/login-attempt.entity'
import { Session } from '../../database/entities/session.entity'
import type { CurrentUser } from './current-user'

type SessionRow = CurrentUser & { lastUsedAt: Date }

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

  async createSession(
    session: Pick<Session, 'tokenHash' | 'propertyId' | 'userId' | 'device'>,
  ): Promise<void> {
    await this.db.getRepository(Session).insert(session)
  }

  async findSession(tokenHash: string, maxIdleDays: number): Promise<SessionRow | null> {
    const [row] = await this.db.query(
      `SELECT s.id AS "sessionId", s.user_id AS "userId", s.property_id AS "propertyId", m.role,
              u.name, p.name AS "propertyName", u.must_change_password AS "mustChangePassword", s.last_used_at AS "lastUsedAt"
         FROM sessions s
         JOIN property_members m ON m.property_id = s.property_id AND m.user_id = s.user_id
         JOIN users u ON u.id = s.user_id
         JOIN properties p ON p.id = s.property_id
        WHERE s.token_hash = $1 AND u.disabled_at IS NULL
          AND s.last_used_at > now() - make_interval(days => $2)`,
      [tokenHash, maxIdleDays],
    )
    return row ?? null
  }

  async touchSession(id: string): Promise<void> {
    await this.db.query('UPDATE sessions SET last_used_at = now() WHERE id = $1', [id])
  }

  async deleteSession(id: string): Promise<void> {
    await this.db.getRepository(Session).delete(id)
  }

  async deleteOtherSessions(userId: string, keepId: string): Promise<void> {
    await this.db.getRepository(Session).delete({ userId, id: Not(keepId) })
  }

  async deleteExpired(maxIdleDays: number): Promise<void> {
    await this.db.query('DELETE FROM sessions WHERE last_used_at <= now() - make_interval(days => $1)', [
      maxIdleDays,
    ])
    await this.db.query('DELETE FROM login_attempts WHERE expires_at <= now()')
  }
}
