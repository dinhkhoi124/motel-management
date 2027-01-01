import { Injectable } from '@nestjs/common'
import { DataSource, type EntityManager } from 'typeorm'
import { BankTransaction } from '../../database/entities/bank-transaction.entity'

export type NewTransaction = Pick<
  BankTransaction,
  'propertyId' | 'providerId' | 'amount' | 'content' | 'reference' | 'receivedAt'
>

export type OpenTransaction = Pick<
  BankTransaction,
  'id' | 'amount' | 'content' | 'receivedAt' | 'ignoredAt'
> & {
  /** What no payment covers. */
  left: number
}

const COLUMNS = `t.id, t.amount, t.content, t.received_at AS "receivedAt", t.ignored_at AS "ignoredAt",
  (t.amount - COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.transaction_id = t.id), 0))::int AS "left"`

@Injectable()
export class BankRepository {
  constructor(private readonly db: DataSource) {}

  transaction<T>(work: (tx: EntityManager) => Promise<T>): Promise<T> {
    return this.db.transaction(work)
  }

  /** Messages about the same property take turns, so that two about the same money see each other. */
  async takeTurn(tx: EntityManager, propertyId: string): Promise<void> {
    await tx.query("SELECT pg_advisory_xact_lock(hashtextextended('bank ' || $1, 0))", [propertyId])
  }

  hasProviderId(tx: EntityManager, providerId: string): Promise<boolean> {
    return tx.existsBy(BankTransaction, { providerId })
  }

  /** Others of the same amount and second. */
  alike(tx: EntityManager, { propertyId, amount, receivedAt }: NewTransaction): Promise<BankTransaction[]> {
    return tx.findBy(BankTransaction, { propertyId, amount, receivedAt })
  }

  async insert(tx: EntityManager, transaction: NewTransaction): Promise<string> {
    const { identifiers } = await tx.insert(BankTransaction, transaction)
    return identifiers[0]?.id
  }

  /** What waits for a person, and what was lately found not to be rent. */
  open(propertyId: string, ignoredDays: number): Promise<OpenTransaction[]> {
    return this.db.query(
      `SELECT * FROM (SELECT ${COLUMNS} FROM bank_transactions t WHERE t.property_id = $1) open
        WHERE "left" > 0 AND ("ignoredAt" IS NULL OR "ignoredAt" > now() - make_interval(days => $2))
        ORDER BY "receivedAt" DESC`,
      [propertyId, ignoredDays],
    )
  }

  /** Locked, so that two phones cannot give away the same money. */
  async findLocked(tx: EntityManager, propertyId: string, id: string): Promise<OpenTransaction | null> {
    // A lock that still lets payments point to the row, or taking a payment back could wait for it forever.
    await tx.query('SELECT 1 FROM bank_transactions WHERE property_id = $1 AND id = $2 FOR NO KEY UPDATE', [
      propertyId,
      id,
    ])
    const sql = `SELECT ${COLUMNS} FROM bank_transactions t WHERE t.property_id = $1 AND t.id = $2`
    return (await tx.query(sql, [propertyId, id]))[0] ?? null
  }

  async setIgnored(tx: EntityManager, id: string, ignored: boolean): Promise<void> {
    await tx.update(BankTransaction, id, { ignoredAt: ignored ? new Date() : null })
  }
}
