import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import type { Role } from '../../database/entities/property-member.entity'
import { isDuplicate } from '../../database/errors'
import { AuditService } from '../audit/audit.service'
import type { CurrentUser } from '../auth/current-user'
import { SessionsService } from '../sessions/sessions.service'
import { hashPassword, temporaryPassword, verifyPassword } from './password'
import { UsersRepository } from './users.repository'

export interface Member {
  userId: string
  propertyId: string
  role: Role
}

@Injectable()
export class UsersService {
  /** Compared against when the phone number is unknown, so both answers take the same time. */
  private readonly decoy = hashPassword(temporaryPassword())

  constructor(
    private readonly repository: UsersRepository,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
  ) {}

  /** The first account of a property. Returns the temporary password, which is stored nowhere else. */
  async createProperty(property: string, name: string, phone: string): Promise<string> {
    const password = temporaryPassword()
    const passwordHash = await hashPassword(password)
    await this.repository.transaction(async (tx) => {
      const propertyId = await this.repository.createProperty(tx, property)
      const userId = await this.repository.createUser(tx, { phone, name, passwordHash })
      await this.repository.addMember(tx, propertyId, userId, 'support')
    })
    return password
  }

  async checkPassword(phone: string, password: string): Promise<Member | null> {
    const member = await this.repository.findMemberByPhone(phone)
    const right = await verifyPassword(password, member?.user?.passwordHash ?? (await this.decoy))
    return member && right
      ? { userId: member.userId, propertyId: member.propertyId, role: member.role }
      : null
  }

  async isPassword(userId: string, password: string): Promise<boolean> {
    const user = await this.repository.findUser(userId)
    return user !== null && verifyPassword(password, user.passwordHash)
  }

  /** Signs the other devices out, because someone else may know the old password. */
  async choosePassword(user: CurrentUser, password: string): Promise<void> {
    const passwordHash = await hashPassword(password)
    await this.repository.transaction(async (tx) => {
      await this.repository.setPassword(tx, user.userId, passwordHash, false)
      await this.sessions.endOfUser(tx, user.userId, user.sessionId)
    })
  }

  async list(by: CurrentUser) {
    const [members, sessions] = await Promise.all([
      this.repository.listMembers(by.propertyId),
      this.sessions.listOfProperty(by.propertyId),
    ])
    return members.flatMap(({ user, role }) =>
      user
        ? {
            id: user.id,
            name: user.name,
            phone: user.phone,
            role,
            isMe: user.id === by.userId,
            isDisabled: user.disabledAt !== null,
            hasTemporaryPassword: user.mustChangePassword,
            devices: sessions
              .filter((session) => session.userId === user.id)
              .map(({ device, lastUsedAt }) => ({ device, lastUsedAt })),
          }
        : [],
    )
  }

  /** Returns the temporary password. */
  async add(by: CurrentUser, user: { name: string; phone: string; role: Role }): Promise<string> {
    const password = temporaryPassword()
    const passwordHash = await hashPassword(password)
    try {
      await this.repository.transaction(async (tx) => {
        const id = await this.repository.createUser(tx, { name: user.name, phone: user.phone, passwordHash })
        await this.repository.addMember(tx, by.propertyId, id, user.role)
        await this.audit.record(tx, by, 'user.add', id)
      })
    } catch (error) {
      if (isDuplicate(error, 'users_phone_key')) throw new ConflictException({ code: 'phone_taken' })
      throw error
    }
    return password
  }

  /** Returns the temporary password. */
  async resetPassword(by: CurrentUser, userId: string): Promise<string> {
    await this.refuseUnknown(by, userId)
    // Their own password would be replaced while they are using it.
    if (userId === by.userId) throw new ConflictException({ code: 'own_account' })
    const password = temporaryPassword()
    const passwordHash = await hashPassword(password)
    await this.repository.transaction(async (tx) => {
      await this.repository.setPassword(tx, userId, passwordHash, true)
      await this.sessions.endOfUser(tx, userId)
      await this.audit.record(tx, by, 'user.reset_password', userId)
    })
    return password
  }

  async signOutEverywhere(by: CurrentUser, userId: string): Promise<void> {
    await this.refuseUnknown(by, userId)
    await this.repository.transaction(async (tx) => {
      await this.sessions.endOfUser(tx, userId)
      await this.audit.record(tx, by, 'user.sign_out', userId)
    })
  }

  /** Keeps the account, because bills and the audit log name who did what. */
  async disable(by: CurrentUser, userId: string): Promise<void> {
    await this.refuseUnknown(by, userId)
    // Nobody could open it again if the last support person locked themselves out.
    if (userId === by.userId) throw new ConflictException({ code: 'own_account' })
    await this.repository.transaction(async (tx) => {
      await this.repository.setDisabled(tx, userId, new Date())
      await this.sessions.endOfUser(tx, userId)
      await this.audit.record(tx, by, 'user.disable', userId)
    })
  }

  async enable(by: CurrentUser, userId: string): Promise<void> {
    await this.refuseUnknown(by, userId)
    await this.repository.transaction(async (tx) => {
      await this.repository.setDisabled(tx, userId, null)
      await this.audit.record(tx, by, 'user.enable', userId)
    })
  }

  private async refuseUnknown(by: CurrentUser, userId: string): Promise<void> {
    if (!(await this.repository.isMember(by.propertyId, userId)))
      throw new NotFoundException({ code: 'not_found' })
  }
}
