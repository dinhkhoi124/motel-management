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

  /** Returns those who had one. */
  async forgetIdNumbers(tx: EntityManager, ids: string[]): Promise<Pick<Tenant, 'id' | 'propertyId'>[]> {
    const [tenants] = await tx.query(
      `UPDATE tenants SET id_number_encrypted = NULL, id_number_last4 = NULL, id_number_consent_at = NULL
        WHERE id = ANY($1) AND id_number_encrypted IS NOT NULL
        RETURNING id, property_id AS "propertyId"`,
      [ids],
    )
    return tenants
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
