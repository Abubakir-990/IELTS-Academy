import "server-only";

/** Server-only secrets. Never import this module from client components. */
export const serverEnv = {
  supabaseServiceKey: process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  geminiModel: process.env.GEMINI_MODEL || "gemini-3.8-flash",
  aiTimeoutMs: Number(process.env.AI_TIMEOUT_MS || 60_000),
  superAdminEmail: (process.env.SUPER_ADMIN_EMAIL || "").toLowerCase(),
  cronSecret: process.env.CRON_SECRET || "",
};

export function isServiceRoleConfigured(): boolean {
  return Boolean(serverEnv.supabaseServiceKey);
}

export function isAiConfigured(): boolean {
  return Boolean(serverEnv.geminiApiKey);
}
