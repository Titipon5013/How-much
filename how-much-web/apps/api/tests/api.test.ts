import { describe, expect, test } from "bun:test";
import { createApp } from "../src/app";
import { loadConfig } from "../src/config";
import { LlmTimeoutError } from "../src/llm";

function makeTestConfig(overrides: Record<string, string> = {}) {
  return loadConfig({
    PORT: "3001",
    ALLOWED_ORIGINS: "http://localhost:5173",
    LLM_API_KEY: "test-key",
    LLM_BASE_URL: "https://example.com/v1",
    LLM_MODEL: "test-model",
    RATE_LIMIT_MAX: "5",
    RATE_LIMIT_WINDOW_MS: "60000",
    ...overrides,
  });
}

describe("@how-much/api", () => {
  test("GET /api/v1/health returns ok and X-Request-Id", async () => {
    const app = createApp({ config: makeTestConfig() });
    const res = await app.request("/api/v1/health");
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Request-Id")).toMatch(/^req_/);
    const body = (await res.json()) as { status: string; llmEnabled: boolean };
    expect(body.status).toBe("ok");
    expect(body.llmEnabled).toBe(true);
  });

  test("GET /api/v1/tax-rules/2569 returns 2569 rules with Cache-Control", async () => {
    const app = createApp({ config: makeTestConfig() });
    const res = await app.request("/api/v1/tax-rules/2569");
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toContain("max-age=3600");
    const body = (await res.json()) as { taxYear: number; caps: { socialSecurity: number } };
    expect(body.taxYear).toBe(2569);
    expect(body.caps.socialSecurity).toBe(10500);
  });

  test("GET /api/v1/tax-rules/2575 returns 404 NOT_FOUND with consistent error contract", async () => {
    const app = createApp({ config: makeTestConfig() });
    const res = await app.request("/api/v1/tax-rules/2575");
    expect(res.status).toBe(404);
    const body = (await res.json()) as { error: { code: string; requestId: string } };
    expect(body.error.code).toBe("NOT_FOUND");
    expect(body.error.requestId).toMatch(/^req_/);
  });

  test("POST /api/v1/tax-parses validates input and returns structured draft", async () => {
    const app = createApp({
      config: makeTestConfig(),
      llmCaller: async () => ({
        draft: {
          incomes: [
            {
              label: "เงินเดือน",
              type: "40_1",
              grossAnnual: 336000,
              withholdingTax: 0,
            },
          ],
          deductions: { socialSecurity: 10500 },
        },
        uncertainties: [
          { field: "incomes[0].withholdingTax", reason: "ไม่ได้ระบุหัก ณ ที่จ่าย" },
        ],
      }),
    });

    const res = await app.request("/api/v1/tax-parses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        taxYear: 2569,
        text: "เงินเดือน 28,000 ประกันสังคมเต็ม",
      }),
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      draft: { incomes: Array<{ id: string; type: string }> };
      meta: { requiresUserConfirmation: boolean };
    };
    expect(body.draft.incomes[0]?.type).toBe("INCOME_40_1");
    expect(body.draft.incomes[0]?.id).toBe("inc_1");
    expect(body.meta.requiresUserConfirmation).toBe(true);
  });

  test("POST /api/v1/tax-parses returns 422 on short text and 504 on LLM timeout", async () => {
    const app = createApp({
      config: makeTestConfig(),
      llmCaller: async () => {
        throw new LlmTimeoutError();
      },
    });

    const badRes = await app.request("/api/v1/tax-parses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taxYear: 2569, text: "hi" }),
    });
    expect(badRes.status).toBe(422);

    const timeoutRes = await app.request("/api/v1/tax-parses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taxYear: 2569, text: "เงินเดือน 30,000 บาท" }),
    });
    expect(timeoutRes.status).toBe(504);
    const body = (await timeoutRes.json()) as { error: { code: string } };
    expect(body.error.code).toBe("UPSTREAM_TIMEOUT");
  });

  test("Rate limiter returns 429 RATE_LIMITED with Retry-After header", async () => {
    const app = createApp({
      config: makeTestConfig({ RATE_LIMIT_MAX: "2" }),
      llmCaller: async () => ({
        draft: { incomes: [], deductions: {} },
        uncertainties: [],
      }),
    });

    const payload = JSON.stringify({ taxYear: 2569, text: "เงินเดือน 25,000 บาท" });
    const reqInit = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "203.0.113.10",
      },
      body: payload,
    };

    expect((await app.request("/api/v1/tax-parses", reqInit)).status).toBe(200);
    expect((await app.request("/api/v1/tax-parses", reqInit)).status).toBe(200);
    const limited = await app.request("/api/v1/tax-parses", reqInit);
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBeTruthy();
  });
});
