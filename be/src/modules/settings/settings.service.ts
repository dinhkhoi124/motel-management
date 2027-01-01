import { Injectable } from '@nestjs/common'
import { isDuplicate } from '../../database/errors'
import { fieldProblem } from '../../http/field-problem'
import { type AuditAction, AuditService } from '../audit/audit.service'
import type { CurrentUser } from '../auth/current-user'
import { BANKS } from './banks'
import { DEFAULT_MESSAGE } from './message'
import { SettingsRepository, type SettingValues } from './settings.repository'

export interface BankAccount {
  bin: string
  bank: string
  number: string
  name: string
}

@Injectable()
export class SettingsService {
  constructor(
    private readonly repository: SettingsRepository,
    private readonly audit: AuditService,
  ) {}

  async get(propertyId: string) {
    const { account, message } = await this.find(propertyId)
    return { account, message, defaultMessage: DEFAULT_MESSAGE, banks: BANKS }
  }

  async find(
    propertyId: string,
  ): Promise<{ property: string; account: BankAccount | null; message: string }> {
    const settings = await this.repository.find(propertyId)
    const { bankBin: bin, accountNumber: number, accountName: name } = settings ?? {}
    return {
      property: await this.repository.propertyName(propertyId),
      account: bin && number && name ? { bin, bank: BANKS[bin] ?? '', number, name } : null,
      message: settings?.message ?? DEFAULT_MESSAGE,
    }
  }

  /** Whose bank account it is, for a message of the bank. */
  async propertyOfAccount(number: string): Promise<string | null> {
    return (await this.repository.findByAccount(number))?.propertyId ?? null
  }

  async accounts(): Promise<{ propertyId: string; accountNumber: string }[]> {
    const all = await this.repository.withAccount()
    return all.map(({ propertyId, accountNumber }) => ({ propertyId, accountNumber: accountNumber ?? '' }))
  }

  async bankCheckedAt(propertyId: string): Promise<Date | null> {
    return (await this.repository.find(propertyId))?.bankCheckedAt ?? null
  }

  async markBankChecked(propertyId: string): Promise<void> {
    await this.repository.markBankChecked(propertyId)
  }

  async saveAccount(by: CurrentUser, { bin, number, name }: Omit<BankAccount, 'bank'>): Promise<void> {
    try {
      const values = { bankBin: bin, accountNumber: number, accountName: name }
      await this.save(by, 'settings.account', values)
    } catch (error) {
      if (isDuplicate(error, 'collection_settings_account_key')) throw fieldProblem('number', 'account_taken')
      throw error
    }
  }

  async saveMessage(by: CurrentUser, message: string): Promise<void> {
    await this.save(by, 'settings.message', { message: message === DEFAULT_MESSAGE ? null : message })
  }

  private async save(by: CurrentUser, action: AuditAction, values: SettingValues): Promise<void> {
    await this.repository.transaction(async (tx) => {
      await this.repository.save(tx, by.propertyId, values)
      await this.audit.record(tx, by, action, null)
    })
  }
}
