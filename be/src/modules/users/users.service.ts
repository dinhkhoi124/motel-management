import { Injectable } from '@nestjs/common'
import type { Role } from '../../database/entities/property-member.entity'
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

  constructor(private readonly repository: UsersRepository) {}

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

  async setPassword(userId: string, password: string): Promise<void> {
    await this.repository.setPassword(userId, await hashPassword(password), false)
  }
}
