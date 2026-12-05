import "server-only";
import { createAdminClient } from "@/lib/supabase/server";

/**
 * Fixed-window rate limiter backed by Postgres (public.check_rate_limit), so
 * limits hold across serverless instances. Fails closed on database errors.
 */
export async function checkRateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("check_rate_limit", {
    p_key: key.slice(0, 200),
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("[rate-limit] check failed", error.message);
    return false;
  }
  return data === true;
}
