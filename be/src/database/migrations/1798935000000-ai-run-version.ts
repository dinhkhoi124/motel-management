import type { MigrationInterface, QueryRunner } from 'typeorm'

export class AiRunVersion1798935000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    // The default is for the version of the app before this one.
    await queryRunner.query('ALTER TABLE ai_runs ADD COLUMN version integer NOT NULL DEFAULT 1')
    await queryRunner.query('CREATE INDEX ai_runs_created_at_idx ON ai_runs (created_at)')
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX ai_runs_created_at_idx')
    await queryRunner.query('ALTER TABLE ai_runs DROP COLUMN version')
  }
}
