import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common'
import type { EntityManager } from 'typeorm'
import { ENV, type Env } from '../../config/env'
import { addDays, today } from '../../dates'
import { AuditService } from '../audit/audit.service'
import type { CurrentUser } from '../auth/current-user'
import { findCodes } from '../invoices/code'
import { InvoicesService } from '../invoices/invoices.service'
import { SettingsService } from '../settings/settings.service'
import { BANK_CLIENT, type BankClient, type IncomingTransfer } from './bank.client'
import { BankRepository, type NewTransaction, type OpenTransaction } from './bank.repository'
import { messageSchema } from './bank.schema'
import { isSigned } from './signature'

const IGNORED_DAYS = 90
const CHECKED_DAYS = 7

@Injectable()
export class BankService {
  private readonly logger = new Logger(BankService.name)

  constructor(
    private readonly repository: BankRepository,
    private readonly invoices: InvoicesService,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
    @Inject(ENV) private readonly env: Env,
    @Inject(BANK_CLIENT) private readonly client: BankClient | null,
  ) {}

  /** A message of SePay. Any answer but success makes SePay send it again. */
  async receiveMessage(body: Buffer | undefined, headers: { signature?: string; timestamp?: string }) {
    const secret = this.env.SEPAY_WEBHOOK_SECRET
    if (!secret) throw new ServiceUnavailableException({ code: 'bank_off' })
    if (!body || !isSigned(secret, body, headers)) throw new UnauthorizedException({ code: 'not_signed' })
    const message = messageSchema.safeParse(parse(body))
    if (!message.success) {
      // The names of the fields only, never what they hold.
      const fields = message.error.issues.map(({ path }) => path.join('.'))
      this.logger.error(`A message of SePay has unexpected fields: ${fields.join(', ')}`)
      throw new BadRequestException({ code: 'unknown_message' })
    }
    const { id, accountNumber, transferAmount, content, referenceCode, transactionDate } = message.data
    if (message.data.transferType === 'in')
      await this.receive({
        providerId: id,
        accountNumber,
        amount: transferAmount,
        content,
        reference: referenceCode,
        receivedAt: transactionDate,
      })
    return { success: true }
  }

  private async receive({ accountNumber, ...transfer }: IncomingTransfer): Promise<void> {
    const propertyId = await this.settings.propertyOfAccount(accountNumber)
    if (!propertyId) {
      this.logger.error(`Transaction ${transfer.providerId} is for an account that is not in the settings`)
      throw new UnprocessableEntityException({ code: 'unknown_account' })
    }
    const transaction = { ...transfer, propertyId }
    try {
      await this.save(transaction, (tx, id) => this.match(tx, transaction, id))
    } catch (error) {
      // Better an unclear payment that a person sorts out than one that nobody hears of.
      this.logger.error(error)
      await this.save(transaction)
    }
  }

  private async save(
    transaction: NewTransaction,
    match?: (tx: EntityManager, id: string) => Promise<void>,
  ): Promise<void> {
    await this.repository.transaction(async (tx) => {
      await this.repository.takeTurn(tx, transaction.propertyId)
      if (await this.repository.hasProviderId(tx, transaction.providerId)) return
      // The list of SePay might number the same money differently than its messages do.
      const alike = transaction.reference
        ? (await this.repository.alike(tx, transaction)).filter((o) => o.reference === transaction.reference)
        : []
      if (alike.some(({ content }) => plain(content) === plain(transaction.content))) return
      const id = await this.repository.insert(tx, transaction)
      if (alike.length === 0) await match?.(tx, id)
    })
  }

  /** Only a code decides. Without one, or with codes of two tenants, a person does. */
  private async match(tx: EntityManager, transaction: NewTransaction, transactionId: string): Promise<void> {
    const { propertyId, amount, content, receivedAt } = transaction
    const invoices = await this.invoices.withCodes(tx, propertyId, findCodes(content))
    const [first] = invoices
    if (!first || invoices.some(({ leaseId }) => leaseId !== first.leaseId)) return
    const paidOn = today(receivedAt)
    await this.invoices.payTransfer(tx, first, { amount, paidOn, transactionId, createdBy: null })
  }

  async open(propertyId: string) {
    const all = await this.repository.open(propertyId, IGNORED_DAYS)
    return {
      unclear: all.filter(({ ignoredAt }) => !ignoredAt),
      ignored: all.filter(({ ignoredAt }) => ignoredAt),
      isOn: Boolean(this.env.SEPAY_WEBHOOK_SECRET),
      /** The last time that the list of the bank was compared. Null when that is off. */
      checkedAt: this.client ? await this.settings.bankCheckedAt(propertyId) : null,
    }
  }

  /** The chosen bill first, then others of the same tenant. What is left is for the next bill. */
  async assign(by: CurrentUser, id: string, change: { invoiceId: string; amount: number }): Promise<void> {
    await this.withTransaction(by, id, async (tx, { left, receivedAt }) => {
      if (change.amount > left) throw new ConflictException({ code: 'transaction_changed' })
      const invoice = await this.invoices.findActive(tx, by.propertyId, change.invoiceId)
      const { amount } = change
      const money = { amount, paidOn: today(receivedAt), transactionId: id, createdBy: by.userId }
      await this.invoices.payTransfer(tx, invoice, money)
      await this.repository.setIgnored(tx, id, false)
      await this.audit.record(tx, by, 'transaction.assign', id)
    })
  }

  async setIgnored(by: CurrentUser, id: string, ignored: boolean): Promise<void> {
    await this.withTransaction(by, id, async (tx, { left }) => {
      if (left === 0) throw new ConflictException({ code: 'transaction_changed' })
      await this.repository.setIgnored(tx, id, ignored)
      await this.audit.record(tx, by, ignored ? 'transaction.ignore' : 'transaction.restore', id)
    })
  }

  private async withTransaction(
    by: CurrentUser,
    id: string,
    work: (tx: EntityManager, transaction: OpenTransaction) => Promise<void>,
  ): Promise<void> {
    await this.repository.transaction(async (tx) => {
      const transaction = await this.repository.findLocked(tx, by.propertyId, id)
      if (!transaction) throw new NotFoundException({ code: 'not_found' })
      await work(tx, transaction)
    })
  }

  /** Asks SePay for the last days, for messages that never arrived. */
  async check(): Promise<void> {
    if (!this.client) return
    for (const { propertyId, accountNumber } of await this.settings.accounts()) {
      try {
        const transfers = await this.client.incoming(accountNumber, addDays(today(), -CHECKED_DAYS))
        for (const transfer of transfers) await this.receive({ ...transfer, accountNumber })
        await this.settings.markBankChecked(propertyId)
      } catch (error) {
        this.logger.error(error)
      }
    }
  }
}

const plain = (content: string) => content.toUpperCase().replace(/[^A-Z0-9]/g, '')

function parse(body: Buffer): unknown {
  try {
    return JSON.parse(body.toString('utf8'))
  } catch {
    return null
  }
}
