/**
 * Boots an embedded Postgres (PGlite) with stubs for the Supabase-managed
 * `auth` and `storage` schemas and roles, then applies every migration in
 * supabase/migrations. Lets us test schema, constraints and RLS without Docker.
 */
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");

const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

  create schema auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text,
    raw_user_meta_data jsonb,
    created_at timestamptz default now()
  );
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.role() returns text language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.role', true), '') $$;
  grant usage on schema auth to anon, authenticated, service_role;

  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name, '/') $$;
  grant usage on schema storage to anon, authenticated, service_role;
  grant all on storage.objects to authenticated, service_role;
`;

export async function createTestDb(opts: { seed?: boolean } = {}) {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);
  const dir = path.join(ROOT, "supabase/migrations");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    try {
      await db.exec(readFileSync(path.join(dir, file), "utf8"));
    } catch (err) {
      throw new Error(`Migration ${file} failed: ${(err as Error).message}`);
    }
  }
  if (opts.seed) {
    const seedPath = path.join(ROOT, "supabase/seed.sql");
    if (!existsSync(seedPath)) throw new Error("supabase/seed.sql missing — run `npm run seed:sql`");
    try {
      await db.exec(readFileSync(seedPath, "utf8"));
    } catch (err) {
      throw new Error(`seed.sql failed: ${(err as Error).message}`);
    }
  }
  return db;
}

export type TestDb = Awaited<ReturnType<typeof createTestDb>>;

/** Create an auth user; the on_auth_user_created trigger builds the profile. */
export async function createUser(db: TestDb, email: string, meta: Record<string, unknown> = {}) {
  const res = await db.query<{ id: string }>(
    "insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id",
    [email, JSON.stringify(meta)],
  );
  return res.rows[0]!.id;
}

/** Run `fn` as an authenticated Supabase user (or anon) inside a transaction. */
export async function asUser<T>(db: TestDb, userId: string | null, fn: (tx: TestDb) => Promise<T>): Promise<T> {
  await db.exec("begin");
  try {
    if (userId) {
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
      await db.query("select set_config('request.jwt.claim.role', 'authenticated', true)");
      await db.exec("set local role authenticated");
    } else {
      await db.exec("set local role anon");
    }
    const out = await fn(db);
    await db.exec("rollback");
    return out;
  } catch (err) {
    await db.exec("rollback");
    throw err;
  }
}
