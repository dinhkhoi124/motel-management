import { createHash } from 'node:crypto'
import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { fieldProblem } from '../../http/field-problem'
import { SessionsService } from '../sessions/sessions.service'
import { UsersService } from '../users/users.service'
import { AuthRepository } from './auth.repository'
import type { CurrentUser } from './current-user'
import { networkOf } from './network'

const LOCK_MINUTES = 15
const ATTEMPTS_PER_PHONE = 5
/** A whole family shares one address, so this is higher. */
const ATTEMPTS_PER_NETWORK = 30

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex')

@Injectable()
export class AuthService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly users: UsersService,
    private readonly sessions: SessionsService,
  ) {}

  /** Returns the token for the cookie. */
  async signIn(phone: string, password: string, address: string, device: string): Promise<string> {
    const network = networkOf(address)
    // By phone and network together, so that a stranger cannot lock the owner out at home.
    const key = sha256(`phone ${phone} ${network}`)
    const networkKey = sha256(`network ${network}`)
    await this.attempt(networkKey, ATTEMPTS_PER_NETWORK)
    const used = await this.attempt(key, ATTEMPTS_PER_PHONE)

    const member = await this.users.checkPassword(phone, password)
    if (!member) {
      const attemptsLeft = ATTEMPTS_PER_PHONE - used
      if (attemptsLeft === 0) throw locked(LOCK_MINUTES * 60)
      throw new UnauthorizedException({ code: 'wrong_credentials', attemptsLeft })
    }
    await this.repository.clearAttempts(key)
    // Only this one. Clearing them all would let one known account hide many guesses on others.
    await this.repository.undoAttempt(networkKey)
    await this.repository.deleteExpired()
    return this.sessions.start(member.propertyId, member.userId, device)
  }

  async signOut(user: CurrentUser): Promise<void> {
    await this.sessions.end(user.sessionId)
  }

  async replaceTemporaryPassword(user: CurrentUser, password: string): Promise<void> {
    if (!user.mustChangePassword) throw new ConflictException({ code: 'password_already_set' })
    if (await this.users.isPassword(user.userId, password))
      throw new BadRequestException({ code: 'password_unchanged' })
    await this.users.choosePassword(user, password)
  }

  /** Asks again before something sensitive, because a phone may lie around signed in. */
  async confirmPassword(user: CurrentUser, password: string): Promise<void> {
    const key = sha256(`confirm ${user.userId}`)
    await this.attempt(key, ATTEMPTS_PER_PHONE)
    if (!(await this.users.isPassword(user.userId, password)))
      throw fieldProblem('password', 'wrong_password')
    await this.repository.clearAttempts(key)
  }

  private async attempt(key: string, limit: number): Promise<number> {
    const { attempts, expiresAt } = await this.repository.countAttempt(key, limit, LOCK_MINUTES)
    if (attempts > limit) throw locked(Math.max(1, Math.ceil((expiresAt.getTime() - Date.now()) / 1000)))
    return attempts
  }
}

const locked = (retryAfterSeconds: number) => new HttpException({ code: 'locked', retryAfterSeconds }, 429)
