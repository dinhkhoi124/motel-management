import type { MigrationInterface, QueryRunner } from 'typeorm'

export class LeaseCharges1798935120000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE lease_charges (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        property_id uuid NOT NULL,
        lease_id uuid NOT NULL,
        label text NOT NULL,
        amount integer NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT lease_charges_pkey PRIMARY KEY (id),
        CONSTRAINT lease_charges_label_key UNIQUE (lease_id, label),
        CONSTRAINT lease_charges_lease_fkey FOREIGN KEY (property_id, lease_id) REFERENCES leases (property_id, id),
        CONSTRAINT lease_charges_amount_check CHECK (amount > 0)
      )
    `)
    await queryRunner.query(`
      ALTER TABLE invoice_lines
        DROP CONSTRAINT invoice_lines_kind_check,
        ADD CONSTRAINT invoice_lines_kind_check CHECK (
          kind IN (
            'rent', 'refund', 'electricity', 'water', 'trash', 'internet', 'service', 'other', 'rounding', 'credit'
          )
        )
    `)
  }

  /** Fails when a bill already has such a charge, because its total would otherwise be wrong. */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE invoice_lines
        DROP CONSTRAINT invoice_lines_kind_check,
        ADD CONSTRAINT invoice_lines_kind_check CHECK (
          kind IN ('rent', 'refund', 'electricity', 'water', 'trash', 'internet', 'other', 'rounding', 'credit')
        )
    `)
    await queryRunner.query('DROP TABLE lease_charges')
  }
}
