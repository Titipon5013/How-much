import type { MiddlewareHandler } from "hono";
import { jsonError } from "./errors";

export const requestContextMiddleware: MiddlewareHandler = async (c, next) => {
  const requestId = `req_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const start = performance.now();

  c.set("requestId", requestId);
  c.header("X-Request-Id", requestId);

  await next();

  const latencyMs = Math.round(performance.now() - start);
  // Privacy rule: NEVER log request body, text, baseline, or scenarios
  console.info(
    JSON.stringify({
      requestId,
      method: c.req.method,
      path: c.req.path,
      statusCode: c.res.status,
      latencyMs,
    })
  );
};

export function createRateLimiter(maxRequests: number, windowMs: number): MiddlewareHandler {
  const hits = new Map<string, number[]>();

  return async (c, next) => {
    const forwarded = c.req.header("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || c.req.header("x-real-ip") || "local";
    const now = Date.now();
    const cutoff = now - windowMs;

    const existing = (hits.get(ip) ?? []).filter((ts) => ts > cutoff);
    if (existing.length >= maxRequests) {
      const oldest = existing[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      c.header("Retry-After", String(retryAfterSec));
      return jsonError(
        c,
        429,
        "RATE_LIMITED",
        `ยิงคำขอถี่เกินกำหนด กรุณารออีก ${retryAfterSec} วินาทีแล้วลองใหม่`
      );
    }

    existing.push(now);
    hits.set(ip, existing);
    await next();
  };
}
