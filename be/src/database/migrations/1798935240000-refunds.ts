import type { MigrationInterface, QueryRunner } from 'typeorm'

export class Refunds1798935240000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    // Money that went back to a tenant who had left. It is below zero, and above when it is taken back.
    await queryRunner.query(`
      ALTER TABLE payments
        DROP CONSTRAINT payments_method_check,
        DROP CONSTRAINT payments_amount_check,
        ADD CONSTRAINT payments_method_check
          CHECK (method IN ('cash', 'transfer', 'deposit', 'offset', 'refund')),
        ADD CONSTRAINT payments_amount_check CHECK (
          amount <> 0 AND CASE method
            WHEN 'offset' THEN true
            WHEN 'refund' THEN (amount < 0) = (reverses_id IS NULL)
            ELSE (amount > 0) = (reverses_id IS NULL)
          END
        )
    `)
  }

  /** Fails when money went back already, because it would otherwise be missing from the sums. */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE payments
        DROP CONSTRAINT payments_method_check,
        DROP CONSTRAINT payments_amount_check,
        ADD CONSTRAINT payments_method_check CHECK (method IN ('cash', 'transfer', 'deposit', 'offset')),
        ADD CONSTRAINT payments_amount_check CHECK (
          (method = 'offset' AND amount <> 0) OR (reverses_id IS NULL AND amount > 0) OR (reverses_id IS NOT NULL AND amount < 0)
        )
    `)
  }
}
