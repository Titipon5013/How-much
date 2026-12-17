import { describe, expect, test } from "bun:test";
import {
  calculatePersonalTax,
  compareScenarios,
  createDefaultDeductions,
  estimateBreakeven,
  type TaxInput,
} from "../src";

describe("@how-much/tax-engine — calculatePersonalTax (2569)", () => {
  test("1. First Jobber รายได้สุทธิไม่เกิน 150,000 บาท เสียภาษี 0 บาท", () => {
    // Salary 22,000 * 12 = 264,000
    // Expense 50% capped at 100,000 => 100,000
    // Deductions: personal 60,000 + SSO 10,500 = 70,500
    // Net income = 264,000 - 100,000 - 70,500 = 93,500 <= 150,000 => Tax 0
    const input: TaxInput = {
      taxYear: 2569,
      incomes: [
        {
          id: "salary",
          label: "เงินเดือน",
          type: "INCOME_40_1",
          grossAnnual: 264000,
          withholdingTax: 0,
        },
      ],
      deductions: createDefaultDeductions({ socialSecurity: 10500 }),
    };

    const result = calculatePersonalTax(input);
    expect(result.totalIncome).toBe(264000);
    expect(result.totalExpense).toBe(100000);
    expect(result.totalDeductions).toBe(70500);
    expect(result.netIncome).toBe(93500);
    expect(result.finalTaxBeforeWht).toBe(0);
    expect(result.taxPayableOrRefund).toBe(0);
    expect(result.outcome.type).toBe("BREAK_EVEN");
    expect(result.marginalTaxBracket).toBe(0);
  });

  test("2. มนุษย์เงินเดือน + โบนัส + หัก ณ ที่จ่าย (กรณีขอคืนภาษี)", () => {
    // Salary 35,000 * 12 = 420,000 + Bonus 70,000 = 490,000
    // Expense = 100,000
    // Deductions = personal 60,000 + SSO 10,500 + health 19,500 = 90,000
    // Net income = 490,000 - 100,000 - 90,000 = 300,000
    // Progressive tax: 0–150k (0) + 150k–300k (150k * 5% = 7,500) = 7,500
    // WHT = 12,000 => Refund 4,500
    const input: TaxInput = {
      taxYear: 2569,
      incomes: [
        {
          id: "salary",
          label: "เงินเดือน",
          type: "INCOME_40_1",
          grossAnnual: 420000,
          withholdingTax: 8000,
        },
        {
          id: "bonus",
          label: "โบนัส",
          type: "INCOME_40_1",
          grossAnnual: 70000,
          withholdingTax: 4000,
        },
      ],
      deductions: createDefaultDeductions({
        socialSecurity: 10500,
        healthInsurance: 19500,
      }),
    };

    const result = calculatePersonalTax(input);
    expect(result.totalIncome).toBe(490000);
    expect(result.netIncome).toBe(300000);
    expect(result.finalTaxBeforeWht).toBe(7500);
    expect(result.withholdingTaxTotal).toBe(12000);
    expect(result.taxPayableOrRefund).toBe(-4500);
    expect(result.outcome).toEqual({ type: "REFUND", amount: 4500 });
    expect(result.marginalTaxBracket).toBe(0.05);
  });

  test("3. ฟรีแลนซ์ 40(2) + เงินเดือน 40(1) ชนเพดานค่าใช้จ่ายรวม 100,000 บาท", () => {
    const input: TaxInput = {
      taxYear: 2569,
      incomes: [
        {
          id: "salary",
          label: "เงินเดือน",
          type: "INCOME_40_1",
          grossAnnual: 300000,
          withholdingTax: 0,
        },
        {
          id: "freelance",
          label: "ฟรีแลนซ์",
          type: "INCOME_40_2",
          grossAnnual: 150000,
          withholdingTax: 4500,
        },
      ],
      deductions: createDefaultDeductions({ socialSecurity: 10500 }),
    };

    const result = calculatePersonalTax(input);
    expect(result.totalIncome).toBe(450000);
    // Combined 40(1) + 40(2) = 450,000 * 50% = 225,000 -> capped at 100,000 (NOT 200,000)
    expect(result.totalExpense).toBe(100000);
    expect(result.warnings.some((w) => w.includes("40(1) และ 40(2)"))).toBe(true);
  });

  test("4. ประกันสุขภาพ + ประกันชีวิตเกินเพดาน 100,000 บาท (สุขภาพ max 25,000)", () => {
    const input: TaxInput = {
      taxYear: 2569,
      incomes: [
        {
          id: "salary",
          label: "เงินเดือน",
          type: "INCOME_40_1",
          grossAnnual: 800000,
          withholdingTax: 0,
        },
      ],
      deductions: createDefaultDeductions({
        healthInsurance: 30000, // capped to 25,000
        lifeInsurance: 90000,   // combined capped to 100,000 => life gets 75,000
      }),
    };

    const result = calculatePersonalTax(input);
    expect(result.deductionsApplied.healthInsurance).toBe(25000);
    expect(result.deductionsApplied.lifeInsurance).toBe(75000);
    expect(result.warnings.length).toBeGreaterThanOrEqual(2);
  });

  test("5. กลุ่มเกษียณรวมเกิน 500,000 และซื้อ Thai ESG เพิ่มแยกวงเงินได้สูงสุด 300,000", () => {
    const input: TaxInput = {
      taxYear: 2569,
      incomes: [
        {
          id: "salary",
          label: "เงินเดือน",
          type: "INCOME_40_1",
          grossAnnual: 2000000,
          withholdingTax: 0,
        },
      ],
      deductions: createDefaultDeductions({
        pvdOrGpf: 200000,
        annuityInsurance: 150000,
        rmf: 250000, // total retirement = 600,000 -> capped at 500,000
        thaiEsgAndEsgxNew: 300000, // separate 30% / 300,000 cap -> full 300,000 applied!
      }),
    };

    const result = calculatePersonalTax(input);
    const retirementApplied =
      (result.deductionsApplied.pvdOrGpf ?? 0) +
      (result.deductionsApplied.annuityInsurance ?? 0) +
      (result.deductionsApplied.rmf ?? 0) +
      (result.deductionsApplied.nsf ?? 0);

    expect(retirementApplied).toBe(500000);
    expect(result.deductionsApplied.thaiEsgAndEsgxNew).toBe(300000);
    expect(result.warnings.some((w) => w.includes("500,000"))).toBe(true);
  });

  test("6a. รายได้ 40(8) เข้าเกณฑ์วิธี 0.5% แต่ <= 5,000 บาท จึงได้รับการยกเว้น", () => {
    // 40(8) gross 800,000 with actual expense 750,000 => net income = 0 (progressive tax = 0)
    // 0.5% of 800,000 = 4,000 <= 5,000 => EXEMPT! Final tax stays 0.
    const input: TaxInput = {
      taxYear: 2569,
      incomes: [
        {
          id: "shop",
          label: "ขายของออนไลน์",
          type: "INCOME_40_8",
          grossAnnual: 800000,
          withholdingTax: 0,
          expenseMethod: "ACTUAL",
          actualExpense: 750000,
        },
      ],
      deductions: createDefaultDeductions(),
    };

    const result = calculatePersonalTax(input);
    expect(result.taxByProgressiveMethod).toBe(0);
    expect(result.taxByHalfPercentMethod).toBe(4000);
    expect(result.isHalfPercentExempt).toBe(true);
    expect(result.usedMethod).toBe("PROGRESSIVE");
    expect(result.finalTaxBeforeWht).toBe(0);
  });

  test("6b. รายได้ 40(8) เข้าเกณฑ์วิธี 0.5% และ > 5,000 บาท ต้องเสียตามวิธี 0.5%", () => {
    // 40(8) gross 2,000,000 with actual expense 1,850,000 => net = 90,000 (progressive tax = 0)
    // 0.5% of 2,000,000 = 10,000 > 5,000 => must pay 10,000!
    const input: TaxInput = {
      taxYear: 2569,
      incomes: [
        {
          id: "shop",
          label: "ขายของออนไลน์",
          type: "INCOME_40_8",
          grossAnnual: 2000000,
          withholdingTax: 0,
          expenseMethod: "ACTUAL",
          actualExpense: 1850000,
        },
      ],
      deductions: createDefaultDeductions(),
    };

    const result = calculatePersonalTax(input);
    expect(result.taxByProgressiveMethod).toBe(0);
    expect(result.taxByHalfPercentMethod).toBe(10000);
    expect(result.isHalfPercentExempt).toBe(false);
    expect(result.usedMethod).toBe("HALF_PERCENT");
    expect(result.finalTaxBeforeWht).toBe(10000);
  });

  test("7. บริจาค 2 เท่าร่วมกับบริจาคทั่วไปชนเพดาน 10% (หัก 2 เท่าก่อน)", () => {
    // Income 660,000 - Expense 100,000 - Personal 60,000 = 500,000 before donation
    // 10% cap = 50,000
    // Double donation = 20,000 (x2 = 40,000) -> applied 40,000, remaining cap 10,000
    // General donation = 25,000 -> applied 10,000
    const input: TaxInput = {
      taxYear: 2569,
      incomes: [
        {
          id: "salary",
          label: "เงินเดือน",
          type: "INCOME_40_1",
          grossAnnual: 660000,
          withholdingTax: 0,
        },
      ],
      deductions: createDefaultDeductions({
        doubleDonation: 20000,
        generalDonation: 25000,
      }),
    };

    const result = calculatePersonalTax(input);
    expect(result.deductionsApplied.doubleDonation).toBe(40000);
    expect(result.deductionsApplied.generalDonation).toBe(10000);
    expect(result.netIncome).toBe(450000);
    expect(result.warnings.some((w) => w.includes("10%"))).toBe(true);
  });
});

describe("@how-much/tax-engine — compareScenarios & estimateBreakeven", () => {
  test("compareScenarios คำนวณ deltaTax และ effectiveReturnOnCashOut ถูกต้อง", () => {
    const baseline: TaxInput = {
      taxYear: 2569,
      incomes: [
        {
          id: "salary",
          label: "เงินเดือน",
          type: "INCOME_40_1",
          grossAnnual: 660000,
          withholdingTax: 0,
        },
      ],
      deductions: createDefaultDeductions({ socialSecurity: 10500 }),
    };

    const variantInput: TaxInput = {
      ...baseline,
      deductions: {
        ...baseline.deductions,
        thaiEsgAndEsgxNew: 50000,
      },
    };

    const diff = compareScenarios(baseline, [
      {
        id: "sc_esg",
        name: "ซื้อ Thai ESG 50,000",
        input: variantInput,
        cashOut: 50000,
        lockupLabel: "5 ปี",
      },
    ]);

    expect(diff.comparisons).toHaveLength(1);
    const sc = diff.comparisons[0]!;
    // Net income drops from 489,500 to 439,500 (all in 10% bracket) => saves 5,000 THB
    expect(sc.deltaTax).toBe(-5000);
    expect(sc.effectiveReturnOnCashOut).toBe(0.1);
  });

  test("estimateBreakeven แจ้งเตือน VAT 1.8M และเทียบ SME vs บุคคลธรรมดาถูกต้อง", () => {
    const result = estimateBreakeven({
      taxYear: 2569,
      annualRevenue: 3000000,
      actualAnnualCost: 1500000,
      directorAnnualSalary: 600000,
    });

    expect(result.isOverVatThreshold).toBe(true);
    expect(result.vatThreshold).toBe(1800000);
    // Corporate profit = 3,000,000 - 1,500,000 - 600,000 = 900,000
    // SME corp tax: 0-300k (0) + 300k-900k (600k * 15% = 90,000) = 90,000
    expect(result.smeCompany.corporateTax).toBe(90000);
    expect(result.recommendedOption).toBe("SME_COMPANY");
    expect(result.taxSavingsVsBestIndividual).toBeGreaterThan(0);
  });
});
