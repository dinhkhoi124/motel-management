import type { MigrationInterface, QueryRunner } from 'typeorm'

export class AiRuns1798848000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE ai_runs (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        purpose text NOT NULL,
        status text NOT NULL,
        reason text,
        model text,
        input_tokens integer,
        output_tokens integer,
        duration_ms integer NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT ai_runs_pkey PRIMARY KEY (id),
        CONSTRAINT ai_runs_status_check CHECK (status IN ('ai', 'template'))
      )
    `)
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE ai_runs')
  }
}
