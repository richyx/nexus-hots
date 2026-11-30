import { createHash } from "node:crypto";

import { createAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";

export function getRequestIp(request: Request) {
  const vercelForwarded = process.env.VERCEL
    ? request.headers.get("x-vercel-forwarded-for")
    : null;
  const forwarded = request.headers.get("x-forwarded-for");
  return (
    vercelForwarded?.split(",")[0]?.trim() ||
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

function hashIp(ip: string) {
  const salt = process.env.RATE_LIMIT_SALT || "nexus-local-development";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}

export async function consumeRateLimit(
  request: Request,
  scope: "upload" | "submission" | "inspection",
  limit: number,
  windowSeconds: number,
) {
  const ipHash = hashIp(getRequestIp(request));

  if (!isSupabaseConfigured()) {
    return { allowed: false, ipHash };
  }

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("consume_public_rate_limit", {
    p_key: `${scope}:${ipHash}`,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("Nexus rate-limit RPC failed", error.message);
    return { allowed: false, ipHash };
  }
  return { allowed: Boolean(data), ipHash };
}

