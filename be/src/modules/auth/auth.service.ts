import { createHash, randomBytes } from 'node:crypto'
import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { UsersService } from '../users/users.service'
import { AuthRepository } from './auth.repository'
import type { CurrentUser } from './current-user'
import { networkOf } from './network'

export const SESSION_DAYS = 90
const LOCK_MINUTES = 15
const ATTEMPTS_PER_PHONE = 5
/** A whole family shares one address, so this is higher. */
const ATTEMPTS_PER_NETWORK = 30
const TOUCH_AFTER_MS = 60 * 60 * 1000

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex')

@Injectable()
export class AuthService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly users: UsersService,
  ) {}

  /** Returns the token for the cookie. */
  async signIn(phone: string, password: string, address: string, device: string): Promise<string> {
    const network = networkOf(address)
    // By phone and network together, so that a stranger cannot lock the owner out at home.
    const key = sha256(`phone ${phone} ${network}`)
    await this.attempt(sha256(`network ${network}`), ATTEMPTS_PER_NETWORK)
    const used = await this.attempt(key, ATTEMPTS_PER_PHONE)

    const member = await this.users.checkPassword(phone, password)
    if (!member) {
      const attemptsLeft = ATTEMPTS_PER_PHONE - used
      if (attemptsLeft === 0) throw locked(LOCK_MINUTES * 60)
      throw new UnauthorizedException({ code: 'wrong_credentials', attemptsLeft })
    }
    await this.repository.clearAttempts(key)
    await this.repository.deleteExpired(SESSION_DAYS)
    const token = randomBytes(32).toString('base64url')
    await this.repository.createSession({
      tokenHash: sha256(token),
      propertyId: member.propertyId,
      userId: member.userId,
      device,
    })
    return token
  }

  /** `renew` is true once in a while, when the cookie should get a new end date. */
  async findSession(token: string): Promise<{ user: CurrentUser; renew: boolean } | null> {
    const row = await this.repository.findSession(sha256(token), SESSION_DAYS)
    if (!row) return null
    const { lastUsedAt, ...user } = row
    const renew = Date.now() - lastUsedAt.getTime() > TOUCH_AFTER_MS
    if (renew) await this.repository.touchSession(row.sessionId)
    return { user, renew }
  }

  async signOut(user: CurrentUser): Promise<void> {
    await this.repository.deleteSession(user.sessionId)
  }

  async replaceTemporaryPassword(user: CurrentUser, password: string): Promise<void> {
    if (!user.mustChangePassword) throw new ConflictException({ code: 'password_already_set' })
    if (await this.users.isPassword(user.userId, password))
      throw new BadRequestException({ code: 'password_unchanged' })
    await this.users.setPassword(user.userId, password)
    await this.repository.deleteOtherSessions(user.userId, user.sessionId)
  }

  private async attempt(key: string, limit: number): Promise<number> {
    const { attempts, expiresAt } = await this.repository.countAttempt(key, limit, LOCK_MINUTES)
    if (attempts > limit) throw locked(Math.max(1, Math.ceil((expiresAt.getTime() - Date.now()) / 1000)))
    return attempts
  }
}

const locked = (retryAfterSeconds: number) => new HttpException({ code: 'locked', retryAfterSeconds }, 429)
