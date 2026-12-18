import type { MiddlewareHandler } from "hono";

export const requestContextMiddleware: MiddlewareHandler = async (c, next) => {
  const requestId = `req_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const start = performance.now();

  c.set("requestId", requestId);
  c.header("X-Request-Id", requestId);

  await next();

  const latencyMs = Math.round(performance.now() - start);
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
