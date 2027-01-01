import type { MigrationInterface, QueryRunner } from 'typeorm'

export class Expenses1798934940000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE expenses (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        property_id uuid NOT NULL,
        -- The month it belongs to, which may be earlier than the day of payment.
        month date NOT NULL,
        spent_on date NOT NULL,
        category text NOT NULL,
        amount integer NOT NULL,
        -- What the electricity company measured, to compare its price with ours.
        kwh integer,
        note text NOT NULL,
        created_by uuid NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        voided_at timestamptz,
        CONSTRAINT expenses_pkey PRIMARY KEY (id),
        CONSTRAINT expenses_property_fkey FOREIGN KEY (property_id) REFERENCES properties (id),
        CONSTRAINT expenses_user_fkey FOREIGN KEY (created_by) REFERENCES users (id),
        CONSTRAINT expenses_month_check CHECK (EXTRACT(day FROM month) = 1),
        CONSTRAINT expenses_category_check CHECK (
          category IN ('repair', 'electricity', 'water', 'internet', 'trash', 'tax', 'other')
        ),
        CONSTRAINT expenses_amount_check CHECK (amount > 0),
        CONSTRAINT expenses_kwh_check CHECK (kwh IS NULL OR (kwh > 0 AND category = 'electricity'))
      )
    `)
    await queryRunner.query('CREATE INDEX expenses_property_month_idx ON expenses (property_id, month)')
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE expenses')
  }
}
