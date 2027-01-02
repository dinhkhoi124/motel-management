import type { DataSourceOptions } from 'typeorm'
import { AiRun } from './entities/ai-run.entity'
import { AuditEntry } from './entities/audit-entry.entity'
import { BankTransaction } from './entities/bank-transaction.entity'
import { CollectionSettings } from './entities/collection-settings.entity'
import { Expense } from './entities/expense.entity'
import { Invoice } from './entities/invoice.entity'
import { InvoiceLine } from './entities/invoice-line.entity'
import { Lease } from './entities/lease.entity'
import { LeaseCharge } from './entities/lease-charge.entity'
import { LeaseTerm } from './entities/lease-term.entity'
import { LoginAttempt } from './entities/login-attempt.entity'
import { MeterReading } from './entities/meter-reading.entity'
import { MoveOut } from './entities/move-out.entity'
import { Payment } from './entities/payment.entity'
import { PriceList } from './entities/price-list.entity'
import { Property } from './entities/property.entity'
import { PropertyMember } from './entities/property-member.entity'
import { ReadingDraft } from './entities/reading-draft.entity'
import { Room } from './entities/room.entity'
import { Session } from './entities/session.entity'
import { Tenant } from './entities/tenant.entity'
import { User } from './entities/user.entity'

export function databaseOptions(url: string): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities: [
      AiRun,
      AuditEntry,
      BankTransaction,
      CollectionSettings,
      Expense,
      Invoice,
      InvoiceLine,
      ReadingDraft,
      Lease,
      LeaseCharge,
      LeaseTerm,
      LoginAttempt,
      MeterReading,
      MoveOut,
      Payment,
      PriceList,
      Property,
      PropertyMember,
      Room,
      Session,
      Tenant,
      User,
    ],
    migrations: [`${__dirname}/migrations/*{.ts,.js}`],
    // Tables change through migrations only, and the app never runs them itself.
    synchronize: false,
    migrationsRun: false,
    migrationsTransactionMode: 'each',
    // gen_random_uuid() is built into Postgres.
    uuidExtension: 'pgcrypto',
    installExtensions: false,
    extra: { connectionTimeoutMillis: 5000, statement_timeout: 15000 },
  }
}
