export type TaxYear = 2569;

export type IncomeId = string & { readonly __brand: "IncomeId" };
export type ScenarioId = string & { readonly __brand: "ScenarioId" };

export function asIncomeId(id: string): IncomeId {
  return id as IncomeId;
}

export function asScenarioId(id: string): ScenarioId {
  return id as ScenarioId;
}

export type IncomeType =
  | "INCOME_40_1" // เงินเดือน โบนัส ค่าจ้างประจำ
  | "INCOME_40_2" // ฟรีแลนซ์ รับจ้างทั่วไป ค่านายหน้า
  | "INCOME_40_3" // ค่าลิขสิทธิ์ ค่ากู๊ดวิลล์
  | "INCOME_40_4" // ดอกเบี้ย เงินปันผล
  | "INCOME_40_5" // ค่าเช่าทรัพย์สิน
  | "INCOME_40_6" // วิชาชีพอิสระ (แพทย์ ทนาย บัญชี วิศวกร ฯลฯ)
  | "INCOME_40_7" // รับเหมาก่อสร้าง/จัดหาวัสดุ
  | "INCOME_40_8"; // ขายของออนไลน์ ธุรกิจ การพาณิชย์ และอื่นๆ

export type ExpenseMethod = "LUMP_SUM" | "ACTUAL";

export interface IncomeItem {
  id: IncomeId | string;
  label: string;
  type: IncomeType;
  grossAnnual: number;
  withholdingTax: number;
  expenseMethod?: ExpenseMethod;
  actualExpense?: number;
}

export interface DeductionsInput {
  // กลุ่มส่วนตัวและครอบครัว
  personal: boolean;
  spouseNoIncome: boolean;
  childrenRegular: number;
  childrenFrom2561: number;
  prenatalAndBirth: number;
  parentsCount: number;
  disabledCareCount: number;

  // กลุ่มประกันและสังคม
  socialSecurity: number;
  lifeInsurance: number;
  healthInsurance: number;
  parentHealthInsurance: number;
  spouseLifeInsurance: number;

  // กลุ่มเกษียณ (รวมทุกตัวในกลุ่มนี้ <= 500,000)
  pvdOrGpf: number;
  annuityInsurance: number;
  rmf: number;
  nsf: number;

  // กลุ่มความยั่งยืนและมาตรการรัฐ (ปี 2569)
  thaiEsgAndEsgxNew: number;
  thaiEsgxFromLtf: number;
  homeLoanInterest: number;
  solarRooftop: number;
  visualArtPurchase: number;
  socialEnterprise: number;

  // เงินบริจาค (คำนวณหลังหักค่าใช้จ่ายและลดหย่อนอื่นแล้ว)
  generalDonation: number;
  doubleDonation: number;
  politicalDonation: number;
}

export interface TaxInput {
  taxYear: TaxYear;
  incomes: IncomeItem[];
  deductions: DeductionsInput;
}

export interface BracketBreakdownItem {
  min: number;
  max: number | null;
  rate: number;
  taxableAmount: number;
  taxAmount: number;
}

export interface DeductionDetail {
  key: string;
  label: string;
  claimed: number;
  applied: number;
  isCapped: boolean;
}

export type TaxOutcome =
  | { type: "PAY_MORE"; amount: number }
  | { type: "REFUND"; amount: number }
  | { type: "BREAK_EVEN"; amount: 0 };

export interface TaxResult {
  taxYear: number;
  totalIncome: number;
  totalExpense: number;
  deductionsApplied: Record<string, number>;
  deductionDetails: DeductionDetail[];
  totalDeductions: number;
  netIncome: number;
  taxByProgressiveMethod: number;
  taxByHalfPercentMethod: number;
  isHalfPercentExempt: boolean;
  usedMethod: "PROGRESSIVE" | "HALF_PERCENT";
  finalTaxBeforeWht: number;
  withholdingTaxTotal: number;
  taxPayableOrRefund: number;
  outcome: TaxOutcome;
  effectiveTaxRate: number;
  marginalTaxBracket: number;
  bracketBreakdown: BracketBreakdownItem[];
  warnings: string[];
}

export interface ScenarioVariant {
  id: ScenarioId | string;
  name: string;
  input: TaxInput;
  cashOut: number;
  lockupLabel: string;
}

export interface ScenarioComparisonItem {
  id: ScenarioId | string;
  name: string;
  result: TaxResult;
  deltaTax: number; // negative means tax saved
  cashOut: number;
  lockupLabel: string;
  effectiveReturnOnCashOut: number | null;
}

export interface ScenarioDiffResult {
  baseline: TaxResult;
  comparisons: ScenarioComparisonItem[];
}

export interface BreakevenInput {
  taxYear: TaxYear;
  annualRevenue: number;
  actualAnnualCost: number;
  directorAnnualSalary: number;
  existingPersonalDeductions?: Partial<DeductionsInput>;
}

export interface BreakevenOptionSummary {
  label: string;
  taxableProfitOrIncome: number;
  corporateTax: number;
  personalTax: number;
  totalTax: number;
  effectiveTaxRate: number;
  notes: string[];
}

export interface BreakevenResult {
  taxYear: number;
  annualRevenue: number;
  actualAnnualCost: number;
  estimatedProfit: number;
  individualLumpSum: BreakevenOptionSummary;
  individualActual: BreakevenOptionSummary;
  smeCompany: BreakevenOptionSummary;
  recommendedOption: "INDIVIDUAL_LUMP_SUM" | "INDIVIDUAL_ACTUAL" | "SME_COMPANY";
  taxSavingsVsBestIndividual: number;
  isNearVatThreshold: boolean;
  isOverVatThreshold: boolean;
  vatThreshold: number;
  disclaimer: string;
}

export interface TaxBracketRule {
  min: number;
  max: number | null;
  rate: number;
}

export interface TaxRules {
  taxYear: TaxYear;
  version: string;
  brackets: TaxBracketRule[];
  caps: {
    personal: number;
    spouseNoIncome: number;
    childRegular: number;
    childFrom2561: number;
    prenatalAndBirth: number;
    parentPerPerson: number;
    parentsMaxCount: number;
    disabledCarePerPerson: number;
    socialSecurity: number;
    lifeInsurance: number;
    healthInsurance: number;
    lifeAndHealthGroup: number;
    parentHealthInsurance: number;
    spouseLifeInsurance: number;
    pvdOrGpfRate: number;
    pvdOrGpfMax: number;
    annuityRate: number;
    annuityMax: number;
    rmfRate: number;
    rmfMax: number;
    nsfMax: number;
    retirementGroup: number;
    thaiEsgRate: number;
    thaiEsgGroup: number;
    thaiEsgxFromLtf: number;
    homeLoanInterest: number;
    solarRooftop: number;
    visualArtPurchase: number;
    socialEnterprise: number;
    politicalDonation: number;
    donationCapRate: number;
  };
  expenseRates: {
    combined40_1_and_40_2: { rate: number; max: number };
    INCOME_40_3: { rate: number; max: number; allowActual: boolean };
    INCOME_40_4: { rate: number; max: number; allowActual: boolean };
    INCOME_40_5: { rate: number; max: number | null; allowActual: boolean };
    INCOME_40_6: { rate: number; max: number | null; allowActual: boolean };
    INCOME_40_7: { rate: number; max: number | null; allowActual: boolean };
    INCOME_40_8: { rate: number; max: number | null; allowActual: boolean };
  };
  halfPercentRule: {
    minOtherIncome: number;
    rate: number;
    exemptionThreshold: number;
  };
  smeTax: {
    vatThreshold: number;
    vatWarningRatio: number;
    brackets: TaxBracketRule[];
  };
}

export interface TaxEngine {
  calculatePersonalTax(input: TaxInput): TaxResult;
  compareScenarios(baseline: TaxInput, variants: ScenarioVariant[]): ScenarioDiffResult;
  estimateBreakeven(input: BreakevenInput): BreakevenResult;
}
