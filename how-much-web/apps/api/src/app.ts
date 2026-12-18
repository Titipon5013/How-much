import { SUPPORTED_TAX_YEARS, getTaxRules } from "@how-much/tax-engine";
import { Hono } from "hono";
import { cors } from "hono/cors";
import type { AppConfig } from "./config";
import { jsonError } from "./errors";
import { requestContextMiddleware } from "./middleware";

export interface CreateAppOptions {
  config: AppConfig;
}

export type AppEnv = {
  Variables: {
    requestId: string;
  };
};

export function createApp({ config }: CreateAppOptions) {
  const app = new Hono<AppEnv>();

  app.use("*", requestContextMiddleware);
  app.use(
    "/api/*",
    cors({
      origin: (origin) => {
        if (!origin) return config.allowedOrigins[0] ?? "*";
        return config.allowedOrigins.includes(origin) ? origin : "";
      },
      allowMethods: ["GET", "OPTIONS"],
      allowHeaders: ["Content-Type"],
      exposeHeaders: ["X-Request-Id"],
    })
  );

  // 1. Health check
  app.get("/api/v1/health", (c) => {
    return c.json({
      status: "ok",
      supportedTaxYears: [...SUPPORTED_TAX_YEARS],
      timestamp: new Date().toISOString(),
    });
  });

  // 2. Tax rules by year
  app.get("/api/v1/tax-rules/:year", (c) => {
    const rawYear = Number(c.req.param("year"));
    if (!Number.isInteger(rawYear)) {
      return jsonError(c, 400, "BAD_REQUEST", "ปีภาษีต้องเป็นตัวเลขจำนวนเต็ม");
    }

    const rules = getTaxRules(rawYear);
    if (!rules) {
      return jsonError(
        c,
        404,
        "NOT_FOUND",
        `ยังไม่รองรับกฎภาษีสำหรับปี ${rawYear} (รองรับ: ${SUPPORTED_TAX_YEARS.join(", ")})`
      );
    }

    c.header("Cache-Control", "public, max-age=3600");
    return c.json(rules);
  });

  app.notFound((c) => {
    return jsonError(c, 404, "NOT_FOUND", "ไม่พบเส้นทาง API ที่ร้องขอ");
  });

  app.onError((_err, c) => {
    return jsonError(c, 500, "INTERNAL_ERROR", "เกิดข้อผิดพลาดภายในระบบ");
  });

  return app;
}
