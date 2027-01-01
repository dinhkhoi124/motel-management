import type { MigrationInterface, QueryRunner } from 'typeorm'

export class PriceLists1798934640000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE price_lists (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        property_id uuid NOT NULL,
        starts_on date NOT NULL,
        electricity integer NOT NULL,
        water integer NOT NULL,
        trash integer NOT NULL,
        internet integer NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT price_lists_pkey PRIMARY KEY (id),
        CONSTRAINT price_lists_property_start_key UNIQUE (property_id, starts_on),
        CONSTRAINT price_lists_property_fkey FOREIGN KEY (property_id) REFERENCES properties (id),
        CONSTRAINT price_lists_start_check CHECK (EXTRACT(day FROM starts_on) = 1),
        CONSTRAINT price_lists_amount_check CHECK (
          electricity >= 0 AND water >= 0 AND trash >= 0 AND internet >= 0
        )
      )
    `)
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE price_lists')
  }
}
