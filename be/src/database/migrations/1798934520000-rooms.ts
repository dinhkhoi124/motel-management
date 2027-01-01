import type { MigrationInterface, QueryRunner } from 'typeorm'

export class Rooms1798934520000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE rooms (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        property_id uuid NOT NULL,
        code text NOT NULL,
        rent integer NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT rooms_pkey PRIMARY KEY (id),
        CONSTRAINT rooms_property_code_key UNIQUE (property_id, code),
        -- Lets other tables prove that a room belongs to the same property.
        CONSTRAINT rooms_property_id_key UNIQUE (property_id, id),
        CONSTRAINT rooms_property_fkey FOREIGN KEY (property_id) REFERENCES properties (id),
        CONSTRAINT rooms_rent_check CHECK (rent >= 0)
      )
    `)
    await queryRunner.query(`
      CREATE TABLE meter_readings (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        property_id uuid NOT NULL,
        room_id uuid NOT NULL,
        kind text NOT NULL,
        read_on date NOT NULL,
        electricity integer NOT NULL,
        water integer NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT meter_readings_pkey PRIMARY KEY (id),
        CONSTRAINT meter_readings_room_fkey FOREIGN KEY (property_id, room_id) REFERENCES rooms (property_id, id),
        CONSTRAINT meter_readings_kind_check CHECK (kind IN ('initial', 'move_in', 'move_out', 'monthly')),
        CONSTRAINT meter_readings_electricity_check CHECK (electricity >= 0),
        CONSTRAINT meter_readings_water_check CHECK (water >= 0)
      )
    `)
    await queryRunner.query(
      'CREATE INDEX meter_readings_room_read_idx ON meter_readings (property_id, room_id, read_on, created_at)',
    )
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE meter_readings')
    await queryRunner.query('DROP TABLE rooms')
  }
}
