import { SUPPORTED_TAX_YEARS } from "@how-much/tax-engine";
import { z } from "zod";

const finiteNonNegative = z
  .number()
  .finite()
  .min(0)
  .max(1_000_000_000);

const finiteNumber = z.number().finite();

const incomeTypeInput = z.preprocess((val) => {
  if (typeof val === "string") {
    const upper = val.trim().toUpperCase();
    if (upper.startsWith("40_")) {
      return `INCOME_${upper}`;
    }
    return upper;
  }
  return val;
}, z.enum([
  "INCOME_40_1",
  "INCOME_40_2",
  "INCOME_40_3",
  "INCOME_40_4",
  "INCOME_40_5",
  "INCOME_40_6",
  "INCOME_40_7",
  "INCOME_40_8",
]));

const expenseMethodInput = z.preprocess((val) => {
  if (typeof val === "string") return val.trim().toUpperCase();
  return val;
}, z.enum(["LUMP_SUM", "ACTUAL"]));

export const taxParseRequestSchema = z.object({
  taxYear: z
    .number()
    .int()
    .refine((y) => (SUPPORTED_TAX_YEARS as readonly number[]).includes(y), {
      message: `รองรับเฉพาะปีภาษี: ${SUPPORTED_TAX_YEARS.join(", ")}`,
    }),
  text: z
    .string()
    .transform((s) => s.trim())
    .pipe(
      z
        .string()
        .min(5, "กรุณาพิมพ์รายละเอียดอย่างน้อย 5 ตัวอักษร")
        .max(1000, "ข้อความยาวเกิน 1,000 ตัวอักษร")
    ),
});

export const llmParseOutputSchema = z.object({
  draft: z.object({
    incomes: z
      .array(
        z.object({
          id: z.string().min(1).optional(),
          label: z.string().min(1).max(120),
          type: incomeTypeInput,
          grossAnnual: finiteNonNegative,
          withholdingTax: finiteNonNegative.default(0),
          expenseMethod: expenseMethodInput.optional(),
          actualExpense: finiteNonNegative.optional(),
        })
      )
      .max(20)
      .default([]),
    deductions: z
      .object({
        personal: z.boolean().optional(),
        spouseNoIncome: z.boolean().optional(),
        childrenRegular: z.number().int().min(0).max(20).optional(),
        childrenFrom2561: z.number().int().min(0).max(20).optional(),
        prenatalAndBirth: finiteNonNegative.optional(),
        parentsCount: z.number().int().min(0).max(4).optional(),
        disabledCareCount: z.number().int().min(0).max(20).optional(),
        socialSecurity: finiteNonNegative.optional(),
        lifeInsurance: finiteNonNegative.optional(),
        healthInsurance: finiteNonNegative.optional(),
        parentHealthInsurance: finiteNonNegative.optional(),
        spouseLifeInsurance: finiteNonNegative.optional(),
        pvdOrGpf: finiteNonNegative.optional(),
        annuityInsurance: finiteNonNegative.optional(),
        rmf: finiteNonNegative.optional(),
        nsf: finiteNonNegative.optional(),
        thaiEsgAndEsgxNew: finiteNonNegative.optional(),
        thaiEsgxFromLtf: finiteNonNegative.optional(),
        homeLoanInterest: finiteNonNegative.optional(),
        solarRooftop: finiteNonNegative.optional(),
        visualArtPurchase: finiteNonNegative.optional(),
        socialEnterprise: finiteNonNegative.optional(),
        generalDonation: finiteNonNegative.optional(),
        doubleDonation: finiteNonNegative.optional(),
        politicalDonation: finiteNonNegative.optional(),
      })
      .default({}),
  }),
  uncertainties: z
    .array(
      z.object({
        field: z.string().min(1),
        reason: z.string().min(1),
      })
    )
    .max(20)
    .default([]),
});

export const taxAdviceRequestSchema = z.object({
  taxYear: z
    .number()
    .int()
    .refine((y) => (SUPPORTED_TAX_YEARS as readonly number[]).includes(y), {
      message: `รองรับเฉพาะปีภาษี: ${SUPPORTED_TAX_YEARS.join(", ")}`,
    }),
  baseline: z.object({
    label: z.string().min(1).max(120),
    totalIncome: finiteNonNegative,
    netIncome: finiteNonNegative,
    finalTaxBeforeWht: finiteNonNegative,
    taxPayableOrRefund: finiteNumber,
    effectiveTaxRate: finiteNonNegative,
    marginalTaxBracket: finiteNonNegative,
  }),
  scenarios: z
    .array(
      z.object({
        label: z.string().min(1).max(120),
        cashOut: finiteNonNegative,
        lockupLabel: z.string().min(1).max(60),
        finalTaxBeforeWht: finiteNonNegative,
        deltaTax: finiteNumber,
      })
    )
    .min(1, "ต้องมีอย่างน้อย 1 scenario เพื่อขอคำแนะนำ")
    .max(5, "เปรียบเทียบได้สูงสุด 5 scenarios ต่อครั้ง"),
});

export const llmAdviceOutputSchema = z.object({
  summary: z.string().min(1).max(1000),
  highlights: z
    .array(
      z.object({
        scenarioLabel: z.string().min(1),
        verdict: z.string().min(1),
        detail: z.string().min(1),
        tradeoff: z.string().min(1),
      })
    )
    .max(5)
    .default([]),
  disclaimer: z
    .string()
    .min(1)
    .default(
      "คำแนะนำนี้สร้างจากตัวเลขประมาณการเบื้องต้น ไม่ใช่คำปรึกษาทางการเงินหรือกฎหมาย"
    ),
});
