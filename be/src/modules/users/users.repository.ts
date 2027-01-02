import { Injectable } from '@nestjs/common'
import { DataSource, type EntityManager } from 'typeorm'
import { Property } from '../../database/entities/property.entity'
import { PropertyMember, type Role } from '../../database/entities/property-member.entity'
import { User } from '../../database/entities/user.entity'

@Injectable()
export class UsersRepository {
  constructor(private readonly db: DataSource) {}

  transaction<T>(work: (tx: EntityManager) => Promise<T>): Promise<T> {
    return this.db.transaction(work)
  }

  async createProperty(tx: EntityManager, name: string): Promise<string> {
    return (await tx.insert(Property, { name })).identifiers[0]?.id
  }

  async createUser(tx: EntityManager, user: Pick<User, 'phone' | 'name' | 'passwordHash'>): Promise<string> {
    return (await tx.insert(User, user)).identifiers[0]?.id
  }

  async addMember(tx: EntityManager, propertyId: string, userId: string, role: Role): Promise<void> {
    await tx.insert(PropertyMember, { propertyId, userId, role })
  }

  /** With the property the person works on. Each person has one for now. */
  findMemberByPhone(phone: string): Promise<PropertyMember | null> {
    return this.db
      .getRepository(PropertyMember)
      .createQueryBuilder('member')
      .innerJoinAndSelect('member.user', 'user')
      .where('user.phone = :phone AND user.disabledAt IS NULL', { phone })
      .orderBy('member.propertyId')
      .getOne()
  }

  findUser(id: string): Promise<User | null> {
    return this.db.getRepository(User).findOneBy({ id })
  }

  async setPassword(
    tx: EntityManager,
    userId: string,
    passwordHash: string,
    mustChangePassword: boolean,
  ): Promise<void> {
    await tx.update(User, userId, { passwordHash, mustChangePassword })
  }

  async setDisabled(tx: EntityManager, userId: string, disabledAt: Date | null): Promise<void> {
    await tx.update(User, userId, { disabledAt })
  }

  listMembers(propertyId: string): Promise<PropertyMember[]> {
    return this.db.getRepository(PropertyMember).find({
      where: { propertyId },
      relations: { user: true },
      order: { user: { createdAt: 'ASC' } },
    })
  }

  isMember(propertyId: string, userId: string): Promise<boolean> {
    return this.db.getRepository(PropertyMember).existsBy({ propertyId, userId })
  }
}
