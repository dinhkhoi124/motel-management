import type { MigrationInterface, QueryRunner } from 'typeorm'

export class Accounts1798934400000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE properties (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        name text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT properties_pkey PRIMARY KEY (id)
      )
    `)
    await queryRunner.query(`
      CREATE TABLE users (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        phone text NOT NULL,
        name text NOT NULL,
        password_hash text NOT NULL,
        must_change_password boolean NOT NULL DEFAULT true,
        disabled_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT users_pkey PRIMARY KEY (id),
        CONSTRAINT users_phone_key UNIQUE (phone),
        CONSTRAINT users_phone_check CHECK (phone ~ '^0[0-9]{9}$')
      )
    `)
    await queryRunner.query(`
      CREATE TABLE property_members (
        property_id uuid NOT NULL,
        user_id uuid NOT NULL,
        role text NOT NULL,
        CONSTRAINT property_members_pkey PRIMARY KEY (property_id, user_id),
        CONSTRAINT property_members_property_fkey FOREIGN KEY (property_id) REFERENCES properties (id),
        CONSTRAINT property_members_user_fkey FOREIGN KEY (user_id) REFERENCES users (id),
        CONSTRAINT property_members_role_check CHECK (role IN ('owner', 'support'))
      )
    `)
    // A session belongs to a membership, so removing the member also ends the session.
    await queryRunner.query(`
      CREATE TABLE sessions (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        token_hash text NOT NULL,
        property_id uuid NOT NULL,
        user_id uuid NOT NULL,
        device text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        last_used_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT sessions_pkey PRIMARY KEY (id),
        CONSTRAINT sessions_token_hash_key UNIQUE (token_hash),
        CONSTRAINT sessions_member_fkey FOREIGN KEY (property_id, user_id)
          REFERENCES property_members (property_id, user_id) ON DELETE CASCADE
      )
    `)
    await queryRunner.query('CREATE INDEX sessions_user_idx ON sessions (user_id)')
    await queryRunner.query(`
      CREATE TABLE login_attempts (
        key text NOT NULL,
        attempts integer NOT NULL,
        expires_at timestamptz NOT NULL,
        CONSTRAINT login_attempts_pkey PRIMARY KEY (key)
      )
    `)
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE login_attempts')
    await queryRunner.query('DROP TABLE sessions')
    await queryRunner.query('DROP TABLE property_members')
    await queryRunner.query('DROP TABLE users')
    await queryRunner.query('DROP TABLE properties')
  }
}
