import type { MigrationInterface, QueryRunner } from 'typeorm'

export class BankTransactions1798934820000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE bank_transactions (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        property_id uuid NOT NULL,
        -- The ID at SePay. The same money never counts twice.
        provider_id text NOT NULL,
        amount integer NOT NULL,
        content text NOT NULL,
        reference text NOT NULL,
        received_at timestamptz NOT NULL,
        ignored_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT bank_transactions_pkey PRIMARY KEY (id),
        CONSTRAINT bank_transactions_property_id_key UNIQUE (property_id, id),
        CONSTRAINT bank_transactions_provider_key UNIQUE (provider_id),
        CONSTRAINT bank_transactions_property_fkey FOREIGN KEY (property_id) REFERENCES properties (id),
        CONSTRAINT bank_transactions_amount_check CHECK (amount > 0)
      )
    `)
    await queryRunner.query(
      'CREATE INDEX bank_transactions_property_received_idx ON bank_transactions (property_id, received_at)',
    )
    await queryRunner.query(`
      ALTER TABLE payments
        ADD COLUMN transaction_id uuid,
        ADD CONSTRAINT payments_transaction_fkey FOREIGN KEY (property_id, transaction_id)
          REFERENCES bank_transactions (property_id, id),
        ADD CONSTRAINT payments_transaction_check CHECK (transaction_id IS NULL OR method = 'transfer')
    `)
    await queryRunner.query('CREATE INDEX payments_transaction_idx ON payments (transaction_id)')
    await queryRunner.query('ALTER TABLE collection_settings ADD COLUMN bank_checked_at timestamptz')
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE collection_settings DROP COLUMN bank_checked_at')
    await queryRunner.query('ALTER TABLE payments DROP COLUMN transaction_id')
    await queryRunner.query('DROP TABLE bank_transactions')
  }
}
