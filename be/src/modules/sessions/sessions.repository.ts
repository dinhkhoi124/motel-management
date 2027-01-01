import { Injectable } from '@nestjs/common'
import { DataSource, type EntityManager } from 'typeorm'
import { Session } from '../../database/entities/session.entity'
import type { CurrentUser } from '../auth/current-user'

type SessionRow = CurrentUser & { lastUsedAt: Date }

@Injectable()
export class SessionsRepository {
  constructor(private readonly db: DataSource) {}

  async create(session: Pick<Session, 'tokenHash' | 'propertyId' | 'userId' | 'device'>): Promise<void> {
    await this.db.getRepository(Session).insert(session)
  }

  async find(tokenHash: string, maxIdleDays: number): Promise<SessionRow | null> {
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

  async touch(id: string): Promise<void> {
    await this.db.query('UPDATE sessions SET last_used_at = now() WHERE id = $1', [id])
  }

  async delete(id: string): Promise<void> {
    await this.db.getRepository(Session).delete(id)
  }

  /** All sessions of a person, or all but the one they are using. */
  async deleteOfUser(tx: EntityManager, userId: string, exceptId: string | null = null): Promise<void> {
    await tx.query('DELETE FROM sessions WHERE user_id = $1 AND id IS DISTINCT FROM $2', [userId, exceptId])
  }

  async deleteExpired(maxIdleDays: number): Promise<void> {
    await this.db.query('DELETE FROM sessions WHERE last_used_at <= now() - make_interval(days => $1)', [
      maxIdleDays,
    ])
  }

  async listOfProperty(
    propertyId: string,
    maxIdleDays: number,
  ): Promise<Pick<Session, 'userId' | 'device' | 'lastUsedAt'>[]> {
    return this.db.query(
      `SELECT user_id AS "userId", device, last_used_at AS "lastUsedAt" FROM sessions
        WHERE property_id = $1 AND last_used_at > now() - make_interval(days => $2)
        ORDER BY last_used_at DESC`,
      [propertyId, maxIdleDays],
    )
  }
}
