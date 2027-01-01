import { Injectable } from '@nestjs/common'
import { type EntityManager, In, IsNull, Not } from 'typeorm'
import { Tenant } from '../../database/entities/tenant.entity'

@Injectable()
export class TenantsRepository {
  async insert(tx: EntityManager, tenant: Omit<Tenant, 'createdAt' | 'property'>): Promise<void> {
    await tx.insert(Tenant, tenant)
  }

  async withIdNumber(tx: EntityManager, propertyId: string, ids: string[]) {
    const tenants = await tx.find(Tenant, {
      select: { id: true, idNumberEncrypted: true },
      where: { propertyId, id: In(ids), idNumberEncrypted: Not(IsNull()) },
    })
    return tenants as (Tenant & { idNumberEncrypted: Buffer })[]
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
