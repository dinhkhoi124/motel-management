import type { MigrationInterface, QueryRunner } from 'typeorm'

export class AuditLog1798934460000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE audit_log (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        property_id uuid NOT NULL,
        user_id uuid NOT NULL,
        action text NOT NULL,
        subject_id uuid,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT audit_log_pkey PRIMARY KEY (id),
        CONSTRAINT audit_log_property_fkey FOREIGN KEY (property_id) REFERENCES properties (id),
        CONSTRAINT audit_log_user_fkey FOREIGN KEY (user_id) REFERENCES users (id)
      )
    `)
    await queryRunner.query(
      'CREATE INDEX audit_log_property_created_idx ON audit_log (property_id, created_at)',
    )
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE audit_log')
  }
}
