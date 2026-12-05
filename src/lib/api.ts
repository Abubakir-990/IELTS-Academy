import "server-only";
import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import { getViewer, type Viewer } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/rate-limit";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

export function jsonError(status: number, message: string, code?: string) {
  return NextResponse.json({ error: message, code }, { status });
}

/** Authenticate a route-handler request. Throws ApiError(401/403). */
export async function requireApiViewer(opts: { admin?: boolean } = {}): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) throw new ApiError(401, "You need to sign in.", "unauthenticated");
  if (viewer.profile.is_suspended) throw new ApiError(403, "Your account is suspended.", "suspended");
  if (opts.admin && !viewer.isAdmin) throw new ApiError(403, "Forbidden.", "forbidden");
  return viewer;
}

export async function parseJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new ApiError(400, "Invalid JSON body.", "bad_json");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError(400, parsed.error.issues[0]?.message ?? "Invalid request.", "validation");
  }
  return parsed.data;
}

export async function enforceRateLimit(key: string, limit: number, windowSeconds: number) {
  const ok = await checkRateLimit(key, limit, windowSeconds);
  if (!ok) throw new ApiError(429, "Too many requests. Please slow down and try again shortly.", "rate_limited");
}

/** Wrap a route handler with uniform error handling (no stack traces to clients). */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof ApiError) return jsonError(err.status, err.message, err.code);
      // next/navigation redirect()/notFound() throw special errors — rethrow them.
      if (err && typeof err === "object" && "digest" in err) throw err;
      console.error("[api] unhandled error", err);
      return jsonError(500, "Something went wrong. Please try again.", "internal");
    }
  };
}
