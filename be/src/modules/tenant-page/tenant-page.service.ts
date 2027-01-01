import { Injectable } from '@nestjs/common'
import { InvoicesService } from '../invoices/invoices.service'
import { SettingsService } from '../settings/settings.service'
import type { TenantView } from './html'
import { qrPng, vietQr } from './vietqr'

@Injectable()
export class TenantPageService {
  constructor(
    private readonly invoices: InvoicesService,
    private readonly settings: SettingsService,
  ) {}

  /** What a tenant sees: no phone number, no name and no ID number. */
  async view(token: string): Promise<TenantView | null> {
    const bill = await this.invoices.forTenant(token)
    if (!bill) return null
    const { account, property } = await this.settings.find(bill.propertyId)
    const { code, due } = bill
    if (bill.isVoid || due === 0 || !account || !code) return { property, bill, transfer: null }
    const { bin, bank, number, name } = account
    const png = qrPng(vietQr({ bin, account: number, amount: due, content: code }))
    const qr = `data:image/png;base64,${png.toString('base64')}`
    return { property, bill, transfer: { bank, account: number, name, amount: due, content: code, qr } }
  }
}
