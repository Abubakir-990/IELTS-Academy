#!/usr/bin/env node
/**
 * Grants the super_admin role to an existing account. The super admin role can
 * never be granted from the web app; this script is the only way.
 *
 * Usage:
 *   1. Register the account normally in the app (and confirm the email).
 *   2. Set in your environment (or .env.local):
 *        NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY), SUPER_ADMIN_EMAIL
 *   3. npm run admin:bootstrap
 *
 *   To remove the role from someone:  npm run admin:bootstrap -- --revoke person@example.com
 *
 * No password is created, stored or printed. Run it from a trusted machine only.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvFile(file) {
  const path = resolve(process.cwd(), file);
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}
loadEnvFile(".env.local");
loadEnvFile(".env");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const args = process.argv.slice(2);
const revokeIdx = args.indexOf("--revoke");
const revoke = revokeIdx >= 0;
const email = (revoke ? args[revokeIdx + 1] : process.env.SUPER_ADMIN_EMAIL || "").trim().toLowerCase();

function fail(msg) {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

if (!url || !key) fail("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) must be set.");
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail(revoke ? "Pass the email to revoke: --revoke person@example.com" : "Set SUPER_ADMIN_EMAIL to the account's email address.");

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const { data: profile, error: findError } = await db.from("profiles").select("id, email, full_name").ilike("email", email).maybeSingle();
if (findError) fail(`Could not query profiles: ${findError.message}`);
if (!profile) fail(`No account found for ${email}. Register it in the app first, then run this again.`);

if (revoke) {
  const { count } = await db.from("user_roles").select("user_id", { count: "exact", head: true }).eq("role", "super_admin");
  if ((count ?? 0) <= 1) fail("Refusing to remove the last super admin. Grant the role to someone else first.");
  const { error } = await db.from("user_roles").delete().eq("user_id", profile.id).eq("role", "super_admin");
  if (error) fail(`Could not revoke: ${error.message}`);
  await db.from("admin_audit_log").insert({ actor_id: null, action: "role.revoke_super_admin", target_type: "user", target_id: profile.id, details: { via: "bootstrap-script" } });
  console.log(`✓ Removed super_admin from ${profile.email}.`);
  process.exit(0);
}

const { error } = await db.from("user_roles").upsert({ user_id: profile.id, role: "super_admin" }, { onConflict: "user_id,role", ignoreDuplicates: true });
if (error) fail(`Could not grant the role: ${error.message}`);
// Recovery: a super admin must be able to sign in.
await db.from("profiles").update({ is_suspended: false, suspended_reason: null }).eq("id", profile.id);
await db.from("admin_audit_log").insert({ actor_id: null, action: "role.grant_super_admin", target_type: "user", target_id: profile.id, details: { via: "bootstrap-script" } });
console.log(`✓ ${profile.email} is now a super admin. Sign out and back in, then open /admin.`);
