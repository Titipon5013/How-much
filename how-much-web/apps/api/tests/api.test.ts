import { describe, expect, test } from "bun:test";
import { createApp } from "../src/app";
import { loadConfig } from "../src/config";

function makeTestConfig() {
  return loadConfig({
    PORT: "3001",
    ALLOWED_ORIGINS: "http://localhost:5173",
  });
}

describe("@how-much/api", () => {
  test("GET /api/v1/health returns ok and X-Request-Id", async () => {
    const app = createApp({ config: makeTestConfig() });
    const res = await app.request("/api/v1/health");
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Request-Id")).toMatch(/^req_/);
    const body = (await res.json()) as {
      status: string;
      supportedTaxYears: number[];
    };
    expect(body.status).toBe("ok");
    expect(body.supportedTaxYears).toContain(2569);
  });

  test("GET /api/v1/tax-rules/2569 returns 2569 rules with Cache-Control", async () => {
    const app = createApp({ config: makeTestConfig() });
    const res = await app.request("/api/v1/tax-rules/2569");
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toContain("max-age=3600");
    const body = (await res.json()) as {
      taxYear: number;
      caps: { socialSecurity: number };
    };
    expect(body.taxYear).toBe(2569);
    expect(body.caps.socialSecurity).toBe(10500);
  });

  test("GET /api/v1/tax-rules/abc returns 400 BAD_REQUEST", async () => {
    const app = createApp({ config: makeTestConfig() });
    const res = await app.request("/api/v1/tax-rules/abc");
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: { code: string } };
    expect(body.error.code).toBe("BAD_REQUEST");
  });

  test("GET /api/v1/tax-rules/2575 returns 404 NOT_FOUND with consistent error contract", async () => {
    const app = createApp({ config: makeTestConfig() });
    const res = await app.request("/api/v1/tax-rules/2575");
    expect(res.status).toBe(404);
    const body = (await res.json()) as {
      error: { code: string; requestId: string };
    };
    expect(body.error.code).toBe("NOT_FOUND");
    expect(body.error.requestId).toMatch(/^req_/);
  });
});
