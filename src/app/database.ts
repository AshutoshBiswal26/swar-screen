import { Pool } from "pg";
import type { PGlite } from "@electric-sql/pglite";

const schema = `
CREATE TABLE IF NOT EXISTS swar_users (
  username text PRIMARY KEY, salt text NOT NULL, digest text NOT NULL
);
CREATE TABLE IF NOT EXISTS swar_sessions (
  digest text PRIMARY KEY, owner text NOT NULL REFERENCES swar_users,
  expires timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS swar_jobs (
  id text PRIMARY KEY, owner text NOT NULL REFERENCES swar_users,
  job jsonb NOT NULL, created timestamptz DEFAULT now(), active boolean DEFAULT true
);
CREATE INDEX IF NOT EXISTS swar_owner ON swar_jobs(owner,created);
CREATE TABLE IF NOT EXISTS swar_reports (
  job_id text REFERENCES swar_jobs, attempt text NOT NULL, report jsonb NOT NULL,
  created timestamptz DEFAULT now(), PRIMARY KEY(job_id,attempt)
);
CREATE TABLE IF NOT EXISTS swar_limits (
  bucket text PRIMARY KEY, hits integer NOT NULL, expires timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS swar_profiles (
  candidate text PRIMARY KEY REFERENCES swar_users, profile jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS swar_bookmarks (
  candidate text REFERENCES swar_users, job_id text REFERENCES swar_jobs, PRIMARY KEY(candidate,job_id)
);
CREATE TABLE IF NOT EXISTS swar_external_saves (
 candidate text REFERENCES swar_users, listing text NOT NULL, PRIMARY KEY(candidate,listing)
);
CREATE TABLE IF NOT EXISTS swar_applications (
  ref text PRIMARY KEY, candidate text REFERENCES swar_users NOT NULL, job_id text REFERENCES swar_jobs NOT NULL,
  profile jsonb NOT NULL, stage text NOT NULL DEFAULT 'Applied', created timestamptz NOT NULL DEFAULT now(),
  screening jsonb, UNIQUE(candidate,job_id)
);
CREATE INDEX IF NOT EXISTS swar_app_job ON swar_applications(job_id,created);
`;

async function connect() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (url) {
    const pool = new Pool({
      connectionString: url,
      max: 3,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 8000,
    });
    pool.on("error", () => console.error("Database connection interrupted"));
    try {
      await pool.query(schema);
    } catch (err) {
      await pool.end();
      throw err;
    }
    return pool;
  }
  if (process.env.VERCEL || !process.env.SWAR_LOCAL_DB)
    throw Error("Missing database");
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite(process.env.SWAR_LOCAL_DB);
  await db.exec(schema);
  return db;
}

const shared = globalThis as typeof globalThis & {
  swarDb?: Promise<Pool | PGlite>;
};
export async function query(sql: string, args: unknown[] = []) {
  shared.swarDb ??= connect().catch((e) => {
    delete shared.swarDb;
    throw e;
  });
  const db = await shared.swarDb;
  if (db instanceof Pool) return (await db.query(sql, args)).rows;
  return (await db.query<Record<string, unknown>>(sql, args)).rows;
}
