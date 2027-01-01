import { Injectable } from '@nestjs/common'
import type { EntityManager } from 'typeorm'
import { Tenant } from '../../database/entities/tenant.entity'

@Injectable()
export class TenantsRepository {
  async insert(tx: EntityManager, tenant: Omit<Tenant, 'createdAt' | 'property'>): Promise<void> {
    await tx.insert(Tenant, tenant)
  }

  async update(
    tx: EntityManager,
    propertyId: string,
    id: string,
    values: Partial<Omit<Tenant, 'id' | 'propertyId' | 'createdAt' | 'property'>>,
  ): Promise<void> {
    await tx.update(Tenant, { propertyId, id }, values)
  }
}
