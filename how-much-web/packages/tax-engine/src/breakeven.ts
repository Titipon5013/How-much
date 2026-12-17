import { calculatePersonalTax, computeProgressiveBrackets, roundBaht } from "./calculate";
import { createDefaultDeductions, getTaxRules } from "./rules";
import type { BreakevenInput, BreakevenResult } from "./types";

const BREAKEVEN_DISCLAIMER =
  "ตัวเลขนี้เป็นการประมาณการเบื้องต้นเพื่อเปรียบเทียบภาระภาษีเท่านั้น ยังไม่รวมค่าทำบัญชี/สอบบัญชีรายปี (ประมาณ 15,000–60,000 บาท/ปี), ภาษีหัก ณ ที่จ่ายจากเงินปันผล 10% และค่าใช้จ่ายจัดตั้งบริษัท กรุณาปรึกษาผู้สอบบัญชีหรือผู้เชี่ยวชาญก่อนตัดสินใจ";

export function estimateBreakeven(input: BreakevenInput): BreakevenResult {
  const rules = getTaxRules(input.taxYear);
  if (!rules) {
    throw new Error(`Unsupported tax year: ${input.taxYear}`);
  }

  const annualRevenue = Math.max(0, input.annualRevenue || 0);
  const actualAnnualCost = Math.max(0, input.actualAnnualCost || 0);
  const directorAnnualSalary = Math.max(0, input.directorAnnualSalary || 0);

  const baseDeductions = createDefaultDeductions(
    input.existingPersonalDeductions
  );

  // 1. Individual 40(8) Lump Sum (60% expense)
  const indLumpResult = calculatePersonalTax({
    taxYear: input.taxYear,
    incomes: [
      {
        id: "be_lump",
        label: "รายได้ธุรกิจ 40(8) หักเหมา 60%",
        type: "INCOME_40_8",
        grossAnnual: annualRevenue,
        withholdingTax: 0,
        expenseMethod: "LUMP_SUM",
      },
    ],
    deductions: baseDeductions,
  });

  // 2. Individual 40(8) Actual Expense
  const indActualResult = calculatePersonalTax({
    taxYear: input.taxYear,
    incomes: [
      {
        id: "be_actual",
        label: "รายได้ธุรกิจ 40(8) หักตามจริง",
        type: "INCOME_40_8",
        grossAnnual: annualRevenue,
        withholdingTax: 0,
        expenseMethod: "ACTUAL",
        actualExpense: actualAnnualCost,
      },
    ],
    deductions: baseDeductions,
  });

  // 3. SME Company:
  // Director salary is a deductible corporate expense, taxed as personal 40(1).
  const corporateProfit = roundBaht(
    Math.max(0, annualRevenue - actualAnnualCost - directorAnnualSalary)
  );
  const { totalTax: corporateTax } = computeProgressiveBrackets(
    corporateProfit,
    rules.smeTax.brackets
  );

  const directorPersonalResult = calculatePersonalTax({
    taxYear: input.taxYear,
    incomes:
      directorAnnualSalary > 0
        ? [
            {
              id: "be_dir_salary",
              label: "เงินเดือนกรรมการ 40(1)",
              type: "INCOME_40_1",
              grossAnnual: directorAnnualSalary,
              withholdingTax: 0,
            },
          ]
        : [],
    deductions: baseDeductions,
  });

  const smeTotalTax = roundBaht(
    corporateTax + directorPersonalResult.finalTaxBeforeWht
  );
  const smeEffectiveRate =
    annualRevenue > 0
      ? Math.round((smeTotalTax / annualRevenue) * 10000) / 10000
      : 0;

  const estimatedProfit = roundBaht(
    Math.max(0, annualRevenue - actualAnnualCost)
  );

  const individualLumpSum = {
    label: "บุคคลธรรมดา 40(8) หักเหมา 60%",
    taxableProfitOrIncome: indLumpResult.netIncome,
    corporateTax: 0,
    personalTax: indLumpResult.finalTaxBeforeWht,
    totalTax: indLumpResult.finalTaxBeforeWht,
    effectiveTaxRate: indLumpResult.effectiveTaxRate,
    notes: [
      `หักค่าใช้จ่ายเหมาได้ ${indLumpResult.totalExpense.toLocaleString("th-TH")} บาท ไม่ต้องเก็บเอกสารต้นทุนทุกบิล`,
      ...(indLumpResult.usedMethod === "HALF_PERCENT"
        ? ["เข้าเกณฑ์ภาษีขั้นต่ำ 0.5% ของรายได้รวม"]
        : []),
    ],
  };

  const individualActual = {
    label: "บุคคลธรรมดา 40(8) หักตามจริง",
    taxableProfitOrIncome: indActualResult.netIncome,
    corporateTax: 0,
    personalTax: indActualResult.finalTaxBeforeWht,
    totalTax: indActualResult.finalTaxBeforeWht,
    effectiveTaxRate: indActualResult.effectiveTaxRate,
    notes: [
      `หักต้นทุนตามจริง ${indActualResult.totalExpense.toLocaleString("th-TH")} บาท (ต้องมีเอกสารหลักฐานครบถ้วน)`,
      ...(indActualResult.usedMethod === "HALF_PERCENT"
        ? ["เข้าเกณฑ์ภาษีขั้นต่ำ 0.5% ของรายได้รวม"]
        : []),
    ],
  };

  const smeCompany = {
    label: "บริษัทจำกัด (SME)",
    taxableProfitOrIncome: corporateProfit,
    corporateTax,
    personalTax: directorPersonalResult.finalTaxBeforeWht,
    totalTax: smeTotalTax,
    effectiveTaxRate: smeEffectiveRate,
    notes: [
      `กำไรสุทธิบริษัท ${corporateProfit.toLocaleString("th-TH")} บาท (ยกเว้น 300,000 แรก, 300k–3M เสีย 15%, >3M เสีย 20%)`,
      `ภาษีเงินเดือนกรรมการ (${directorAnnualSalary.toLocaleString("th-TH")} บาท/ปี): ${directorPersonalResult.finalTaxBeforeWht.toLocaleString("th-TH")} บาท`,
    ],
  };

  const bestIndividualTax = Math.min(
    individualLumpSum.totalTax,
    individualActual.totalTax
  );
  const taxSavingsVsBestIndividual = roundBaht(bestIndividualTax - smeTotalTax);

  let recommendedOption:
    | "INDIVIDUAL_LUMP_SUM"
    | "INDIVIDUAL_ACTUAL"
    | "SME_COMPANY";

  if (smeTotalTax < bestIndividualTax) {
    recommendedOption = "SME_COMPANY";
  } else if (individualActual.totalTax < individualLumpSum.totalTax) {
    recommendedOption = "INDIVIDUAL_ACTUAL";
  } else {
    recommendedOption = "INDIVIDUAL_LUMP_SUM";
  }

  const vatThreshold = rules.smeTax.vatThreshold;
  const isOverVatThreshold = annualRevenue > vatThreshold;
  const isNearVatThreshold =
    !isOverVatThreshold &&
    annualRevenue >= vatThreshold * rules.smeTax.vatWarningRatio;

  return {
    taxYear: input.taxYear,
    annualRevenue,
    actualAnnualCost,
    estimatedProfit,
    individualLumpSum,
    individualActual,
    smeCompany,
    recommendedOption,
    taxSavingsVsBestIndividual,
    isNearVatThreshold,
    isOverVatThreshold,
    vatThreshold,
    disclaimer: BREAKEVEN_DISCLAIMER,
  };
}
