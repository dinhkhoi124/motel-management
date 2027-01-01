import type { MigrationInterface, QueryRunner } from 'typeorm'

export class Leases1798934580000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE tenants (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        property_id uuid NOT NULL,
        name text NOT NULL,
        phone text NOT NULL,
        address text NOT NULL,
        id_number_encrypted bytea,
        id_number_last4 text,
        id_number_consent_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT tenants_pkey PRIMARY KEY (id),
        CONSTRAINT tenants_property_id_key UNIQUE (property_id, id),
        CONSTRAINT tenants_property_fkey FOREIGN KEY (property_id) REFERENCES properties (id),
        CONSTRAINT tenants_phone_check CHECK (phone ~ '^0[0-9]{9}$'),
        CONSTRAINT tenants_address_check CHECK (address IN ('con', 'em', 'bạn', 'anh', 'chị')),
        -- A citizen ID number is stored with the consent of the tenant, or not at all.
        CONSTRAINT tenants_id_number_check CHECK (
          num_nonnulls(id_number_encrypted, id_number_last4, id_number_consent_at) IN (0, 3)
        )
      )
    `)
    await queryRunner.query(`
      CREATE TABLE leases (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        property_id uuid NOT NULL,
        room_id uuid NOT NULL,
        tenant_id uuid NOT NULL,
        started_on date NOT NULL,
        ended_on date,
        deposit integer NOT NULL,
        occupants integer NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT leases_pkey PRIMARY KEY (id),
        CONSTRAINT leases_property_id_key UNIQUE (property_id, id),
        CONSTRAINT leases_room_fkey FOREIGN KEY (property_id, room_id) REFERENCES rooms (property_id, id),
        CONSTRAINT leases_tenant_fkey FOREIGN KEY (property_id, tenant_id) REFERENCES tenants (property_id, id),
        CONSTRAINT leases_end_check CHECK (ended_on >= started_on),
        CONSTRAINT leases_deposit_check CHECK (deposit >= 0),
        CONSTRAINT leases_occupants_check CHECK (occupants > 0)
      )
    `)
    await queryRunner.query(
      'CREATE UNIQUE INDEX leases_running_room_key ON leases (room_id) WHERE ended_on IS NULL',
    )
    await queryRunner.query(`
      CREATE TABLE lease_terms (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        property_id uuid NOT NULL,
        lease_id uuid NOT NULL,
        starts_on date NOT NULL,
        ends_on date NOT NULL,
        rent integer NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT lease_terms_pkey PRIMARY KEY (id),
        CONSTRAINT lease_terms_lease_start_key UNIQUE (lease_id, starts_on),
        CONSTRAINT lease_terms_lease_fkey FOREIGN KEY (property_id, lease_id) REFERENCES leases (property_id, id),
        CONSTRAINT lease_terms_end_check CHECK (ends_on > starts_on),
        CONSTRAINT lease_terms_rent_check CHECK (rent >= 0)
      )
    `)
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE lease_terms')
    await queryRunner.query('DROP TABLE leases')
    await queryRunner.query('DROP TABLE tenants')
  }
}
