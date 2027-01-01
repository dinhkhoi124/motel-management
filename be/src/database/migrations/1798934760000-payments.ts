import type { MigrationInterface, QueryRunner } from 'typeorm'

export class Payments1798934760000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE collection_settings (
        property_id uuid NOT NULL,
        bank_bin text,
        account_number text,
        account_name text,
        -- Empty for the text that comes with the app.
        message text,
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT collection_settings_pkey PRIMARY KEY (property_id),
        CONSTRAINT collection_settings_property_fkey FOREIGN KEY (property_id) REFERENCES properties (id),
        CONSTRAINT collection_settings_account_key UNIQUE (account_number),
        CONSTRAINT collection_settings_account_check CHECK (
          num_nonnulls(bank_bin, account_number, account_name) IN (0, 3)
        )
      )
    `)
    // Empty for bills from before this version, and for those of the previous version after a failed release.
    await queryRunner.query(`
      ALTER TABLE invoices
        ADD COLUMN code text,
        ADD COLUMN token text,
        ADD COLUMN sent_at timestamptz,
        ADD CONSTRAINT invoices_code_key UNIQUE (code),
        ADD CONSTRAINT invoices_token_key UNIQUE (token)
    `)
    await queryRunner.query(`
      ALTER TABLE invoice_lines
        DROP CONSTRAINT invoice_lines_kind_check,
        ADD CONSTRAINT invoice_lines_kind_check CHECK (
          kind IN ('rent', 'electricity', 'water', 'trash', 'internet', 'other', 'rounding', 'credit')
        )
    `)
    await queryRunner.query(`
      CREATE TABLE payments (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        property_id uuid NOT NULL,
        invoice_id uuid NOT NULL,
        -- Below zero for the entry that takes a payment back.
        amount integer NOT NULL,
        method text NOT NULL,
        paid_on date NOT NULL,
        reverses_id uuid,
        created_by uuid,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT payments_pkey PRIMARY KEY (id),
        CONSTRAINT payments_property_id_key UNIQUE (property_id, id),
        CONSTRAINT payments_reverses_key UNIQUE (reverses_id),
        CONSTRAINT payments_invoice_fkey FOREIGN KEY (property_id, invoice_id) REFERENCES invoices (property_id, id),
        CONSTRAINT payments_reverses_fkey FOREIGN KEY (property_id, reverses_id) REFERENCES payments (property_id, id),
        CONSTRAINT payments_user_fkey FOREIGN KEY (created_by) REFERENCES users (id),
        CONSTRAINT payments_method_check CHECK (method IN ('cash', 'transfer')),
        CONSTRAINT payments_amount_check CHECK ((reverses_id IS NULL AND amount > 0) OR (reverses_id IS NOT NULL AND amount < 0))
      )
    `)
    await queryRunner.query('CREATE INDEX payments_invoice_idx ON payments (invoice_id)')
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE payments')
    await queryRunner.query("DELETE FROM invoice_lines WHERE kind = 'credit'")
    await queryRunner.query(`
      ALTER TABLE invoice_lines
        DROP CONSTRAINT invoice_lines_kind_check,
        ADD CONSTRAINT invoice_lines_kind_check CHECK (
          kind IN ('rent', 'electricity', 'water', 'trash', 'internet', 'other', 'rounding')
        )
    `)
    await queryRunner.query('ALTER TABLE invoices DROP COLUMN sent_at, DROP COLUMN token, DROP COLUMN code')
    await queryRunner.query('DROP TABLE collection_settings')
  }
}
