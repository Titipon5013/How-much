import type { DeductionsInput, IncomeItem, TaxYear } from "@how-much/tax-engine";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

export interface ParseResponse {
  draft: {
    taxYear: TaxYear;
    incomes: IncomeItem[];
    deductions: Partial<DeductionsInput>;
  };
  uncertainties: Array<{ field: string; reason: string }>;
  meta: {
    requestId: string;
    requiresUserConfirmation: boolean;
  };
}

export interface AdviceRequest {
  taxYear: TaxYear;
  baseline: {
    label: string;
    totalIncome: number;
    netIncome: number;
    finalTaxBeforeWht: number;
    taxPayableOrRefund: number;
    effectiveTaxRate: number;
    marginalTaxBracket: number;
  };
  scenarios: Array<{
    label: string;
    cashOut: number;
    lockupLabel: string;
    finalTaxBeforeWht: number;
    deltaTax: number;
  }>;
}

export interface AdviceResponse {
  summary: string;
  highlights: Array<{
    scenarioLabel: string;
    verdict: string;
    detail: string;
    tradeoff: string;
  }>;
  disclaimer: string;
  meta: {
    requestId: string;
  };
}

export interface ApiErrorShape {
  error?: {
    code?: string;
    message?: string;
  };
}

export async function parseNaturalTaxInput(
  text: string,
  taxYear: TaxYear,
  signal?: AbortSignal
): Promise<ParseResponse> {
  const res = await fetch(`${API_BASE}/api/v1/tax-parses`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ taxYear, text }),
    signal,
  });

  if (!res.ok) {
    let msg = "ไม่สามารถเชื่อมต่อระบบ AI ได้ในขณะนี้ กรุณากรอกข้อมูลในฟอร์มด้วยตนเอง";
    try {
      const err = (await res.json()) as ApiErrorShape;
      if (err.error?.message) msg = err.error.message;
    } catch {
      // ignore non-json
    }
    throw new Error(msg);
  }

  return (await res.json()) as ParseResponse;
}

export async function requestTaxAdvice(
  payload: AdviceRequest,
  signal?: AbortSignal
): Promise<AdviceResponse> {
  const res = await fetch(`${API_BASE}/api/v1/tax-advice`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok) {
    let msg = "ไม่สามารถขอคำแนะนำจาก AI ได้ชั่วคราว";
    try {
      const err = (await res.json()) as ApiErrorShape;
      if (err.error?.message) msg = err.error.message;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  return (await res.json()) as AdviceResponse;
}
