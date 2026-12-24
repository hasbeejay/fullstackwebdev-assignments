import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialFixFlow1760000000000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    // Existing Assignment 3 databases already have these tables.
    await runner.query(`
CREATE TABLE IF NOT EXISTS categories (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  description TEXT NOT NULL,
  active      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS categories_name_lower_unique
  ON categories (LOWER(name));

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  full_name     TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('REQUESTER', 'TECHNICIAN', 'DISPATCHER')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_supported_categories (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, category_id)
);

CREATE TABLE IF NOT EXISTS service_requests (
  id                     SERIAL PRIMARY KEY,
  requester_id           INTEGER NOT NULL REFERENCES users(id),
  title                  TEXT NOT NULL,
  description            TEXT NOT NULL,
  category_id            INTEGER NOT NULL REFERENCES categories(id),
  building               TEXT NOT NULL,
  room                   TEXT NOT NULL,
  priority               TEXT NOT NULL CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH')),
  status                 TEXT NOT NULL CHECK (
                           status IN ('OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'CANCELLED')
                         ),
  assigned_technician_id INTEGER REFERENCES users(id),
  resolution_note        TEXT,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS service_requests_requester_idx
  ON service_requests (requester_id);
CREATE INDEX IF NOT EXISTS service_requests_technician_idx
  ON service_requests (assigned_technician_id);
CREATE INDEX IF NOT EXISTS service_requests_status_idx
  ON service_requests (status);
CREATE INDEX IF NOT EXISTS service_requests_category_idx
  ON service_requests (category_id);

CREATE TABLE IF NOT EXISTS status_history (
  id          SERIAL PRIMARY KEY,
  request_id  INTEGER NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
  from_status TEXT CHECK (
                from_status IS NULL OR
                from_status IN ('OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'CANCELLED')
              ),
  to_status   TEXT NOT NULL CHECK (
                to_status IN ('OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'CANCELLED')
              ),
  actor_id    INTEGER NOT NULL REFERENCES users(id),
  note        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS status_history_request_idx
  ON status_history (request_id);

CREATE TABLE IF NOT EXISTS feedback (
  id           SERIAL PRIMARY KEY,
  request_id   INTEGER NOT NULL UNIQUE REFERENCES service_requests(id) ON DELETE CASCADE,
  requester_id INTEGER NOT NULL REFERENCES users(id),
  technician_id INTEGER REFERENCES users(id),
  rating       INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment      TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`DROP TABLE feedback, status_history, service_requests,
      user_supported_categories, users, categories`);
  }
}
