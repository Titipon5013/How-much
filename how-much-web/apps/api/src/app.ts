import { SUPPORTED_TAX_YEARS, getTaxRules } from "@how-much/tax-engine";
import { Hono } from "hono";
import { cors } from "hono/cors";
import type { AppConfig } from "./config";
import { jsonError } from "./errors";
import {
  ADVISE_SYSTEM_PROMPT,
  LlmTimeoutError,
  LlmUpstreamError,
  PARSE_SYSTEM_PROMPT,
  callLlmJson,
} from "./llm";
import { createRateLimiter, requestContextMiddleware } from "./middleware";
import {
  llmAdviceOutputSchema,
  llmParseOutputSchema,
  taxAdviceRequestSchema,
  taxParseRequestSchema,
} from "./schemas";

export interface CreateAppOptions {
  config: AppConfig;
  llmCaller?: (
    config: AppConfig,
    systemPrompt: string,
    userPrompt: string
  ) => Promise<unknown>;
}

export type AppEnv = {
  Variables: {
    requestId: string;
  };
};

export function createApp({
  config,
  llmCaller = callLlmJson,
}: CreateAppOptions) {
  const app = new Hono<AppEnv>();

  app.use("*", requestContextMiddleware);
  app.use(
    "/api/*",
    cors({
      origin: (origin) => {
        if (!origin) return config.allowedOrigins[0] ?? "*";
        return config.allowedOrigins.includes(origin) ? origin : "";
      },
      allowMethods: ["GET", "POST", "OPTIONS"],
      allowHeaders: ["Content-Type", "Idempotency-Key"],
      exposeHeaders: ["X-Request-Id", "Retry-After"],
    })
  );

  const aiRateLimiter = createRateLimiter(
    config.rateLimitMax,
    config.rateLimitWindowMs
  );

  // 1. Health check
  app.get("/api/v1/health", (c) => {
    return c.json({
      status: "ok",
      supportedTaxYears: [...SUPPORTED_TAX_YEARS],
      llmEnabled: config.llmEnabled,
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

  // 3. Natural language -> Draft TaxInput
  app.post("/api/v1/tax-parses", aiRateLimiter, async (c) => {
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return jsonError(c, 400, "BAD_REQUEST", "รูปแบบ JSON ไม่ถูกต้อง");
    }

    const parsedReq = taxParseRequestSchema.safeParse(rawBody);
    if (!parsedReq.success) {
      return jsonError(
        c,
        422,
        "VALIDATION_ERROR",
        "ข้อมูลคำขอไม่ถูกต้อง",
        parsedReq.error.flatten()
      );
    }

    const { taxYear, text } = parsedReq.data;
    const userPrompt = `ปีภาษี: ${taxYear}\n<user_input>\n${text}\n</user_input>`;

    try {
      const llmRaw = await llmCaller(config, PARSE_SYSTEM_PROMPT, userPrompt);
      const verified = llmParseOutputSchema.safeParse(llmRaw);
      if (!verified.success) {
        return jsonError(
          c,
          502,
          "UPSTREAM_LLM_ERROR",
          "ระบบ AI ตอบกลับในรูปแบบที่ไม่ถูกต้อง กรุณากรอกข้อมูลในฟอร์มด้วยตนเอง",
          verified.error.flatten()
        );
      }

      const incomesWithIds = verified.data.draft.incomes.map((item, idx) => ({
        ...item,
        id: item.id || `inc_${idx + 1}`,
      }));

      return c.json({
        draft: {
          taxYear,
          incomes: incomesWithIds,
          deductions: verified.data.draft.deductions,
        },
        uncertainties: verified.data.uncertainties,
        meta: {
          requestId: c.get("requestId"),
          requiresUserConfirmation: true,
        },
      });
    } catch (err) {
      if (err instanceof LlmTimeoutError) {
        return jsonError(
          c,
          504,
          "UPSTREAM_TIMEOUT",
          "ระบบ AI ใช้เวลาตอบนานเกิน 8 วินาที กรุณาลองใหม่หรือกรอกข้อมูลเองในฟอร์ม"
        );
      }
      if (err instanceof LlmUpstreamError) {
        return jsonError(
          c,
          502,
          "UPSTREAM_LLM_ERROR",
          "ไม่สามารถเชื่อมต่อระบบ AI ได้ชั่วคราว คุณยังใช้งานฟอร์มคำนวณด้วยตนเองได้ 100%"
        );
      }
      return jsonError(
        c,
        500,
        "INTERNAL_ERROR",
        "เกิดข้อผิดพลาดภายในระบบ"
      );
    }
  });

  // 4. TaxResult + Scenarios -> Human-readable advice
  app.post("/api/v1/tax-advice", aiRateLimiter, async (c) => {
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return jsonError(c, 400, "BAD_REQUEST", "รูปแบบ JSON ไม่ถูกต้อง");
    }

    const parsedReq = taxAdviceRequestSchema.safeParse(rawBody);
    if (!parsedReq.success) {
      return jsonError(
        c,
        422,
        "VALIDATION_ERROR",
        "ข้อมูลสำหรับสร้างคำแนะนำไม่ถูกต้อง",
        parsedReq.error.flatten()
      );
    }

    const userPrompt = `ข้อมูลผลคำนวณภาษีจาก Engine (ห้ามคำนวณใหม่):\n${JSON.stringify(parsedReq.data)}`;

    try {
      const llmRaw = await llmCaller(config, ADVISE_SYSTEM_PROMPT, userPrompt);
      const verified = llmAdviceOutputSchema.safeParse(llmRaw);
      if (!verified.success) {
        return jsonError(
          c,
          502,
          "UPSTREAM_LLM_ERROR",
          "ระบบ AI ตอบกลับในรูปแบบที่ไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง"
        );
      }

      return c.json({
        ...verified.data,
        meta: {
          requestId: c.get("requestId"),
        },
      });
    } catch (err) {
      if (err instanceof LlmTimeoutError) {
        return jsonError(
          c,
          504,
          "UPSTREAM_TIMEOUT",
          "ระบบ AI ใช้เวลาตอบนานเกิน 8 วินาที กรุณาลองใหม่อีกครั้ง"
        );
      }
      if (err instanceof LlmUpstreamError) {
        return jsonError(
          c,
          502,
          "UPSTREAM_LLM_ERROR",
          "ไม่สามารถเชื่อมต่อระบบ AI ได้ชั่วคราว"
        );
      }
      return jsonError(c, 500, "INTERNAL_ERROR", "เกิดข้อผิดพลาดภายในระบบ");
    }
  });

  app.notFound((c) => {
    return jsonError(c, 404, "NOT_FOUND", "ไม่พบเส้นทาง API ที่ร้องขอ");
  });

  app.onError((_err, c) => {
    return jsonError(c, 500, "INTERNAL_ERROR", "เกิดข้อผิดพลาดภายในระบบ");
  });

  return app;
}
