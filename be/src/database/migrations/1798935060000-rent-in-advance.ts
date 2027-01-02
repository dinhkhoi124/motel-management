import type { MigrationInterface, QueryRunner } from 'typeorm'

export class RentInAdvance1798935060000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE invoice_lines
        DROP CONSTRAINT invoice_lines_kind_check,
        ADD CONSTRAINT invoice_lines_kind_check CHECK (
          kind IN ('rent', 'refund', 'electricity', 'water', 'trash', 'internet', 'other', 'rounding', 'credit')
        )
    `)
    // The last bill is below zero when more rent goes back than is owed for the meters.
    await queryRunner.query('ALTER TABLE invoices DROP CONSTRAINT invoices_total_check')
    // Two entries that add up to zero move what one bill gives back to another that is not paid.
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

  /** Fails when a bill already uses it, because its money would otherwise be wrong. */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE payments
        DROP CONSTRAINT payments_method_check,
        DROP CONSTRAINT payments_amount_check,
        ADD CONSTRAINT payments_method_check CHECK (method IN ('cash', 'transfer', 'deposit')),
        ADD CONSTRAINT payments_amount_check CHECK ((reverses_id IS NULL AND amount > 0) OR (reverses_id IS NOT NULL AND amount < 0))
    `)
    await queryRunner.query('ALTER TABLE invoices ADD CONSTRAINT invoices_total_check CHECK (total >= 0)')
    await queryRunner.query(`
      ALTER TABLE invoice_lines
        DROP CONSTRAINT invoice_lines_kind_check,
        ADD CONSTRAINT invoice_lines_kind_check CHECK (
          kind IN ('rent', 'electricity', 'water', 'trash', 'internet', 'other', 'rounding', 'credit')
        )
    `)
  }
}
