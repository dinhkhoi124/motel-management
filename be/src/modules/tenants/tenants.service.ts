import { randomUUID } from 'node:crypto'
import { Inject, Injectable } from '@nestjs/common'
import type { EntityManager } from 'typeorm'
import { ENV, type Env } from '../../config/env'
import type { ADDRESSES } from '../../database/entities/tenant.entity'
import { fieldProblem } from '../../http/field-problem'
import { AuditService } from '../audit/audit.service'
import { decryptIdNumber, encryptIdNumber } from './id-number'
import { TenantsRepository } from './tenants.repository'

export interface TenantValues {
  name: string
  phone: string
  address: (typeof ADDRESSES)[number]
  /** Left out when it does not change. */
  idNumber?: string
  idNumberConsent: boolean
}

@Injectable()
export class TenantsService {
  constructor(
    private readonly repository: TenantsRepository,
    private readonly audit: AuditService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async add(tx: EntityManager, propertyId: string, values: TenantValues): Promise<string> {
    const id = randomUUID()
    await this.repository.insert(tx, {
      id,
      propertyId,
      ...this.columns(values),
      ...this.idNumber(id, values),
    })
    return id
  }

  /** The full ID numbers, for the file to the police. The caller records who asked. */
  async idNumbers(tx: EntityManager, propertyId: string, ids: string[]): Promise<Map<string, string>> {
    const tenants = await this.repository.withIdNumber(tx, propertyId, ids)
    return new Map(
      tenants.map(({ id, idNumberEncrypted }) => [
        id,
        decryptIdNumber(idNumberEncrypted, id, this.env.ID_NUMBER_KEY),
      ]),
    )
  }

  async forgetIdNumbers(tx: EntityManager, ids: string[]): Promise<void> {
    for (const { id, propertyId } of await this.repository.forgetIdNumbers(tx, ids))
      await this.audit.record(tx, { propertyId, userId: null }, 'tenant.forget_id_number', id)
  }

  /** Withdrawing the consent deletes the ID number. */
  async change(tx: EntityManager, propertyId: string, id: string, values: TenantValues): Promise<void> {
    const keep = values.idNumberConsent && !values.idNumber
    await this.repository.update(tx, propertyId, id, {
      ...this.columns(values),
      ...(!keep && this.idNumber(id, values)),
    })
  }

  private columns({ name, phone, address }: TenantValues) {
    return { name, phone, address }
  }

  private idNumber(id: string, { idNumber, idNumberConsent }: TenantValues) {
    if (!idNumber) return { idNumberEncrypted: null, idNumberLast4: null, idNumberConsentAt: null }
    if (!idNumberConsent) throw fieldProblem('idNumber', 'consent_required')
    return {
      idNumberEncrypted: encryptIdNumber(idNumber, id, this.env.ID_NUMBER_KEY),
      idNumberLast4: idNumber.slice(-4),
      idNumberConsentAt: new Date(),
    }
  }
}
