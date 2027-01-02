import type { MigrationInterface, QueryRunner } from 'typeorm'

export class AuditWithoutUser1798935180000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE audit_log ALTER COLUMN user_id DROP NOT NULL')
  }

  /** Fails when the app itself did something, because nobody else can be named for it. */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE audit_log ALTER COLUMN user_id SET NOT NULL')
  }
}
