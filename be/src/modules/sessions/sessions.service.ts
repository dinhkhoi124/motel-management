import { createHash, randomBytes } from 'node:crypto'
import { Injectable } from '@nestjs/common'
import type { EntityManager } from 'typeorm'
import type { CurrentUser } from '../auth/current-user'
import { SessionsRepository } from './sessions.repository'

export const SESSION_DAYS = 90
const TOUCH_AFTER_MS = 60 * 60 * 1000

const hashOf = (token: string) => createHash('sha256').update(token).digest('hex')

@Injectable()
export class SessionsService {
  constructor(private readonly repository: SessionsRepository) {}

  /** Returns the token for the cookie. */
  async start(propertyId: string, userId: string, device: string): Promise<string> {
    await this.repository.deleteExpired(SESSION_DAYS)
    const token = randomBytes(32).toString('base64url')
    await this.repository.create({ tokenHash: hashOf(token), propertyId, userId, device })
    return token
  }

  /** `renew` is true once in a while, when the cookie should get a new end date. */
  async find(token: string): Promise<{ user: CurrentUser; renew: boolean } | null> {
    const row = await this.repository.find(hashOf(token), SESSION_DAYS)
    if (!row) return null
    const { lastUsedAt, ...user } = row
    const renew = Date.now() - lastUsedAt.getTime() > TOUCH_AFTER_MS
    if (renew) await this.repository.touch(row.sessionId)
    return { user, renew }
  }

  async end(sessionId: string): Promise<void> {
    await this.repository.delete(sessionId)
  }

  async endOfUser(tx: EntityManager, userId: string, exceptId?: string): Promise<void> {
    await this.repository.deleteOfUser(tx, userId, exceptId)
  }

  listOfProperty(propertyId: string) {
    return this.repository.listOfProperty(propertyId, SESSION_DAYS)
  }
}
