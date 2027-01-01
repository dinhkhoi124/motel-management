import type { MigrationInterface, QueryRunner } from 'typeorm'

export class MoveOuts1798934880000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE move_outs (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        property_id uuid NOT NULL,
        lease_id uuid NOT NULL,
        deposit integer NOT NULL,
        -- What the tenant had paid too much.
        credit integer NOT NULL,
        -- Given back to the tenant, or still owed when it is below zero.
        balance integer NOT NULL,
        created_by uuid NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        undone_at timestamptz,
        CONSTRAINT move_outs_pkey PRIMARY KEY (id),
        CONSTRAINT move_outs_lease_fkey FOREIGN KEY (property_id, lease_id) REFERENCES leases (property_id, id),
        CONSTRAINT move_outs_user_fkey FOREIGN KEY (created_by) REFERENCES users (id),
        CONSTRAINT move_outs_amount_check CHECK (deposit >= 0 AND credit >= 0)
      )
    `)
    await queryRunner.query(
      'CREATE UNIQUE INDEX move_outs_lease_key ON move_outs (lease_id) WHERE undone_at IS NULL',
    )
    await queryRunner.query(`
      ALTER TABLE payments
        DROP CONSTRAINT payments_method_check,
        ADD CONSTRAINT payments_method_check CHECK (method IN ('cash', 'transfer', 'deposit'))
    `)
  }

  /** Fails when a deposit has paid a bill, because that money would otherwise disappear. */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE payments
        DROP CONSTRAINT payments_method_check,
        ADD CONSTRAINT payments_method_check CHECK (method IN ('cash', 'transfer'))
    `)
    await queryRunner.query('DROP TABLE move_outs')
  }
}
