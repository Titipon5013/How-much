import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  ALLOWED_ORIGINS: z
    .string()
    .default("http://localhost:5173,http://127.0.0.1:5173"),
  LLM_BASE_URL: z.string().optional(),
  LLM_API_KEY: z.string().optional(),
  LLM_MODEL: z.string().optional(),
  AI_API_URL: z.string().optional(),
  AI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().optional(),
  LLM_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(8000),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).max(1000).default(20),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60000),
});

export interface AppConfig {
  port: number;
  allowedOrigins: string[];
  llmBaseUrl: string;
  llmApiKey: string;
  llmModel: string;
  llmEnabled: boolean;
  llmTimeoutMs: number;
  rateLimitMax: number;
  rateLimitWindowMs: number;
}

function readDotEnvFiles(): Record<string, string> {
  const candidates = [
    resolve(process.cwd(), ".env.local"),
    resolve(process.cwd(), "../../.env.local"),
    resolve(process.cwd(), "../../../.env.local"),
  ];
  const merged: Record<string, string> = {};

  for (const filePath of candidates) {
    if (!existsSync(filePath)) continue;
    try {
      const content = readFileSync(filePath, "utf8");
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        const eqIdx = line.indexOf("=");
        if (eqIdx <= 0) continue;
        const key = line.slice(0, eqIdx).trim();
        const value = line
          .slice(eqIdx + 1)
          .trim()
          .replace(/^["']|["']$/g, "");
        if (!(key in merged)) {
          merged[key] = value;
        }
      }
    } catch {
      // ignore unreadable env files
    }
  }
  return merged;
}

export function loadConfig(
  env?: Record<string, string | undefined>
): AppConfig {
  const sourceEnv = env ?? { ...readDotEnvFiles(), ...process.env };
  const parsed = envSchema.parse(sourceEnv);

  const llmBaseUrl = (
    parsed.LLM_BASE_URL ||
    parsed.AI_API_URL ||
    "https://api.openai.com/v1"
  ).replace(/\/+$/, "");
  const llmApiKey = (parsed.LLM_API_KEY || parsed.AI_API_KEY || "").trim();
  const llmModel = (parsed.LLM_MODEL || parsed.AI_MODEL || "gpt-4o-mini").trim();

  return {
    port: parsed.PORT,
    allowedOrigins: parsed.ALLOWED_ORIGINS.split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    llmBaseUrl,
    llmApiKey,
    llmModel,
    llmEnabled: llmApiKey.length > 0,
    llmTimeoutMs: parsed.LLM_TIMEOUT_MS,
    rateLimitMax: parsed.RATE_LIMIT_MAX,
    rateLimitWindowMs: parsed.RATE_LIMIT_WINDOW_MS,
  };
}
