import { createHash } from "node:crypto";

import { createAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";

export function getRequestIp(request: Request) {
  if (process.env.VERCEL) {
    return request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || null;
  }
  if (process.env.TRUST_PROXY_IP_HEADERS !== "true") return null;

  const forwarded = request.headers.get("x-forwarded-for");
  return (
    forwarded?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    null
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
  const requestIp = getRequestIp(request);
  if (!requestIp) {
    return { allowed: false, unavailable: true, ipHash: "" };
  }
  const ipHash = hashIp(requestIp);

  if (!isSupabaseConfigured()) {
    return { allowed: false, unavailable: true, ipHash };
  }

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("consume_public_rate_limit", {
    p_key: `${scope}:${ipHash}`,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("Nexus rate-limit RPC failed", error.message);
    return { allowed: false, unavailable: true, ipHash };
  }
  return { allowed: Boolean(data), unavailable: false, ipHash };
}

