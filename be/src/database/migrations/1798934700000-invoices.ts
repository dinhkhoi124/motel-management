import type { MigrationInterface, QueryRunner } from 'typeorm'

export class Invoices1798934700000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE meter_readings
        ADD COLUMN lease_id uuid,
        ADD COLUMN electricity_used integer,
        ADD COLUMN water_used integer,
        ADD CONSTRAINT meter_readings_property_id_key UNIQUE (property_id, id),
        ADD CONSTRAINT meter_readings_lease_fkey
          FOREIGN KEY (property_id, lease_id) REFERENCES leases (property_id, id),
        ADD CONSTRAINT meter_readings_used_check CHECK (electricity_used >= 0 AND water_used >= 0)
    `)
    // Each lease of a room has one reading at its start, and one at its end when it is over.
    await queryRunner.query(`
      UPDATE meter_readings AS reading SET lease_id = pair.lease_id
        FROM (
          SELECT readings.id AS reading_id, stays.id AS lease_id
            FROM (
              SELECT id, room_id, kind,
                     row_number() OVER (PARTITION BY room_id, kind ORDER BY read_on, created_at) AS number
                FROM meter_readings WHERE kind IN ('move_in', 'move_out')
            ) AS readings
            JOIN (
              SELECT id, room_id,
                     row_number() OVER (PARTITION BY room_id ORDER BY started_on, created_at) AS number
                FROM leases
            ) AS stays USING (room_id, number)
        ) AS pair
       WHERE pair.reading_id = reading.id
    `)
    await queryRunner.query(`
      CREATE TABLE reading_drafts (
        property_id uuid NOT NULL,
        lease_id uuid NOT NULL,
        month date NOT NULL,
        electricity integer,
        water integer,
        electricity_replaced boolean NOT NULL DEFAULT false,
        water_replaced boolean NOT NULL DEFAULT false,
        electricity_used integer,
        water_used integer,
        revision integer NOT NULL DEFAULT 1,
        updated_by uuid NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT reading_drafts_pkey PRIMARY KEY (lease_id, month),
        CONSTRAINT reading_drafts_lease_fkey FOREIGN KEY (property_id, lease_id) REFERENCES leases (property_id, id),
        CONSTRAINT reading_drafts_user_fkey FOREIGN KEY (updated_by) REFERENCES users (id),
        CONSTRAINT reading_drafts_month_check CHECK (EXTRACT(day FROM month) = 1),
        CONSTRAINT reading_drafts_values_check CHECK (
          electricity >= 0 AND water >= 0 AND electricity_used >= 0 AND water_used >= 0
        )
      )
    `)
    await queryRunner.query(`
      CREATE TABLE invoices (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        property_id uuid NOT NULL,
        lease_id uuid NOT NULL,
        -- The number of the room on the day of the bill. A room can get another number later.
        room_code text NOT NULL,
        month date NOT NULL,
        due_on date NOT NULL,
        total integer NOT NULL,
        reading_id uuid,
        replaces_id uuid,
        voided_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT invoices_pkey PRIMARY KEY (id),
        CONSTRAINT invoices_property_id_key UNIQUE (property_id, id),
        CONSTRAINT invoices_replaces_key UNIQUE (replaces_id),
        CONSTRAINT invoices_lease_fkey FOREIGN KEY (property_id, lease_id) REFERENCES leases (property_id, id),
        CONSTRAINT invoices_reading_fkey FOREIGN KEY (property_id, reading_id) REFERENCES meter_readings (property_id, id),
        CONSTRAINT invoices_replaces_fkey FOREIGN KEY (property_id, replaces_id) REFERENCES invoices (property_id, id),
        CONSTRAINT invoices_month_check CHECK (EXTRACT(day FROM month) = 1),
        CONSTRAINT invoices_total_check CHECK (total >= 0),
        CONSTRAINT invoices_void_check CHECK ((voided_at IS NULL) = (reading_id IS NOT NULL))
      )
    `)
    await queryRunner.query(
      'CREATE UNIQUE INDEX invoices_lease_month_key ON invoices (lease_id, month) WHERE voided_at IS NULL',
    )
    await queryRunner.query('CREATE INDEX invoices_property_month_idx ON invoices (property_id, month)')
    await queryRunner.query(`
      CREATE TABLE invoice_lines (
        property_id uuid NOT NULL,
        invoice_id uuid NOT NULL,
        position integer NOT NULL,
        kind text NOT NULL,
        label text,
        from_value integer,
        to_value integer,
        quantity integer,
        out_of integer,
        unit_price integer,
        amount integer NOT NULL,
        CONSTRAINT invoice_lines_pkey PRIMARY KEY (invoice_id, position),
        CONSTRAINT invoice_lines_invoice_fkey FOREIGN KEY (property_id, invoice_id) REFERENCES invoices (property_id, id),
        CONSTRAINT invoice_lines_kind_check CHECK (
          kind IN ('rent', 'electricity', 'water', 'trash', 'internet', 'other', 'rounding')
        )
      )
    `)
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE invoice_lines')
    await queryRunner.query('DROP TABLE invoices')
    await queryRunner.query('DROP TABLE reading_drafts')
    await queryRunner.query(`
      ALTER TABLE meter_readings
        DROP CONSTRAINT meter_readings_used_check,
        DROP CONSTRAINT meter_readings_lease_fkey,
        DROP CONSTRAINT meter_readings_property_id_key,
        DROP COLUMN water_used,
        DROP COLUMN electricity_used,
        DROP COLUMN lease_id
    `)
  }
}
