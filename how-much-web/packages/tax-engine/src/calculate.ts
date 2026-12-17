import { getTaxRules } from "./rules";
import type {
  BracketBreakdownItem,
  DeductionDetail,
  IncomeItem,
  ScenarioComparisonItem,
  ScenarioDiffResult,
  ScenarioVariant,
  TaxBracketRule,
  TaxInput,
  TaxOutcome,
  TaxResult,
} from "./types";

export function roundBaht(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function clampNonNegative(value: number | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return value;
}

export function computeProgressiveBrackets(
  netIncome: number,
  brackets: TaxBracketRule[]
): {
  totalTax: number;
  marginalRate: number;
  breakdown: BracketBreakdownItem[];
} {
  const safeNet = clampNonNegative(netIncome);
  let totalTax = 0;
  let marginalRate = 0;
  const breakdown: BracketBreakdownItem[] = [];

  for (const bracket of brackets) {
    const upper = bracket.max ?? Infinity;
    const taxableAmount = Math.max(0, Math.min(safeNet, upper) - bracket.min);
    const taxAmount = roundBaht(taxableAmount * bracket.rate);

    if (taxableAmount > 0 || (safeNet === 0 && bracket.min === 0)) {
      marginalRate = bracket.rate;
    }

    totalTax = roundBaht(totalTax + taxAmount);
    breakdown.push({
      min: bracket.min,
      max: bracket.max,
      rate: bracket.rate,
      taxableAmount: roundBaht(taxableAmount),
      taxAmount,
    });
  }

  return { totalTax, marginalRate, breakdown };
}

export function calculatePersonalTax(input: TaxInput): TaxResult {
  const rules = getTaxRules(input.taxYear);
  if (!rules) {
    throw new Error(`Unsupported tax year: ${input.taxYear}`);
  }

  const warnings: string[] = [];
  const incomes: IncomeItem[] = input.incomes ?? [];

  let totalIncome = 0;
  let withholdingTaxTotal = 0;
  let combined40_1_2Gross = 0;
  let has40_1 = false;
  let has40_2 = false;
  let otherIncome40_2_to_8 = 0;
  let otherExpenses = 0;

  for (const item of incomes) {
    const gross = clampNonNegative(item.grossAnnual);
    const wht = clampNonNegative(item.withholdingTax);
    totalIncome = roundBaht(totalIncome + gross);
    withholdingTaxTotal = roundBaht(withholdingTaxTotal + wht);

    if (item.type !== "INCOME_40_1") {
      otherIncome40_2_to_8 = roundBaht(otherIncome40_2_to_8 + gross);
    }

    if (item.type === "INCOME_40_1") {
      has40_1 = true;
      combined40_1_2Gross = roundBaht(combined40_1_2Gross + gross);
      continue;
    }

    if (item.type === "INCOME_40_2") {
      has40_2 = true;
      combined40_1_2Gross = roundBaht(combined40_1_2Gross + gross);
      continue;
    }

    const expRule = rules.expenseRates[item.type];
    const useActual =
      expRule.allowActual &&
      item.expenseMethod === "ACTUAL" &&
      item.actualExpense !== undefined;

    let itemExpense = 0;
    if (useActual) {
      itemExpense = Math.min(clampNonNegative(item.actualExpense), gross);
    } else {
      const lumpSum = gross * expRule.rate;
      itemExpense =
        expRule.max !== null ? Math.min(lumpSum, expRule.max) : lumpSum;
    }
    otherExpenses = roundBaht(otherExpenses + itemExpense);
  }

  // Combined 40(1) + 40(2) lump-sum expense rule: 50% capped at 100,000 THB total
  const raw40_1_2Expense =
    combined40_1_2Gross * rules.expenseRates.combined40_1_and_40_2.rate;
  const combined40_1_2Expense = Math.min(
    raw40_1_2Expense,
    rules.expenseRates.combined40_1_and_40_2.max
  );

  if (
    has40_1 &&
    has40_2 &&
    raw40_1_2Expense > rules.expenseRates.combined40_1_and_40_2.max
  ) {
    warnings.push(
      `เงินได้ 40(1) และ 40(2) รวมกันหักค่าใช้จ่ายเหมาได้สูงสุด ${rules.expenseRates.combined40_1_and_40_2.max.toLocaleString("th-TH")} บาท (ใช้เพดานร่วมกัน)`
    );
  }

  const totalExpense = roundBaht(
    Math.min(combined40_1_2Expense + otherExpenses, totalIncome)
  );

  const d = input.deductions;
  const caps = rules.caps;
  const deductionsApplied: Record<string, number> = {};
  const deductionDetails: DeductionDetail[] = [];

  const recordDeduction = (
    key: string,
    label: string,
    claimed: number,
    applied: number
  ) => {
    const safeClaimed = roundBaht(clampNonNegative(claimed));
    const safeApplied = roundBaht(clampNonNegative(applied));
    deductionsApplied[key] = safeApplied;
    if (safeClaimed > 0 || safeApplied > 0) {
      deductionDetails.push({
        key,
        label,
        claimed: safeClaimed,
        applied: safeApplied,
        isCapped: safeClaimed > safeApplied,
      });
    }
  };

  // 1. Personal & Family
  const personalApplied = d.personal ? caps.personal : 0;
  recordDeduction("personal", "ลดหย่อนส่วนตัว", personalApplied, personalApplied);

  const spouseApplied = d.spouseNoIncome ? caps.spouseNoIncome : 0;
  recordDeduction(
    "spouseNoIncome",
    "คู่สมรสไม่มีเงินได้",
    spouseApplied,
    spouseApplied
  );

  const childrenRegCount = Math.floor(clampNonNegative(d.childrenRegular));
  const childrenRegApplied = childrenRegCount * caps.childRegular;
  recordDeduction(
    "childrenRegular",
    "ลดหย่อนบุตรทั่วไป",
    childrenRegApplied,
    childrenRegApplied
  );

  const children2561Count = Math.floor(clampNonNegative(d.childrenFrom2561));
  const children2561Applied = children2561Count * caps.childFrom2561;
  recordDeduction(
    "childrenFrom2561",
    "ลดหย่อนบุตรคนที่ 2+ (เกิดตั้งแต่ 2561)",
    children2561Applied,
    children2561Applied
  );

  const prenatalClaimed = clampNonNegative(d.prenatalAndBirth);
  const prenatalApplied = Math.min(prenatalClaimed, caps.prenatalAndBirth);
  recordDeduction(
    "prenatalAndBirth",
    "ค่าฝากครรภ์และทำคลอด",
    prenatalClaimed,
    prenatalApplied
  );

  const rawParentsCount = Math.floor(clampNonNegative(d.parentsCount));
  const cappedParentsCount = Math.min(rawParentsCount, caps.parentsMaxCount);
  if (rawParentsCount > caps.parentsMaxCount) {
    warnings.push(
      `ลดหย่อนบิดามารดาใช้สิทธิได้สูงสุด ${caps.parentsMaxCount} คน`
    );
  }
  recordDeduction(
    "parents",
    "อุปการะเลี้ยงดูบิดามารดา",
    rawParentsCount * caps.parentPerPerson,
    cappedParentsCount * caps.parentPerPerson
  );

  const disabledCount = Math.floor(clampNonNegative(d.disabledCareCount));
  const disabledApplied = disabledCount * caps.disabledCarePerPerson;
  recordDeduction(
    "disabledCare",
    "อุปการะผู้พิการหรือทุพพลภาพ",
    disabledApplied,
    disabledApplied
  );

  // 2. Insurance & Social Security
  const ssoClaimed = clampNonNegative(d.socialSecurity);
  const ssoApplied = Math.min(ssoClaimed, caps.socialSecurity);
  if (ssoClaimed > caps.socialSecurity) {
    warnings.push(
      `ประกันสังคมปี ${input.taxYear} ลดหย่อนได้สูงสุด ${caps.socialSecurity.toLocaleString("th-TH")} บาท`
    );
  }
  recordDeduction("socialSecurity", "ประกันสังคม", ssoClaimed, ssoApplied);

  const healthClaimed = clampNonNegative(d.healthInsurance);
  const lifeClaimed = clampNonNegative(d.lifeInsurance);
  const healthApplied = Math.min(healthClaimed, caps.healthInsurance);
  const lifeIndividualCap = Math.min(lifeClaimed, caps.lifeInsurance);
  const remainingLifeHealthGroup = Math.max(
    0,
    caps.lifeAndHealthGroup - healthApplied
  );
  const lifeApplied = Math.min(lifeIndividualCap, remainingLifeHealthGroup);

  if (healthClaimed > caps.healthInsurance) {
    warnings.push(
      `ประกันสุขภาพตนเองลดหย่อนได้สูงสุด ${caps.healthInsurance.toLocaleString("th-TH")} บาท`
    );
  }
  if (healthApplied + lifeIndividualCap > caps.lifeAndHealthGroup) {
    warnings.push(
      `ประกันชีวิตและประกันสุขภาพตนเองรวมกันชนเพดาน ${caps.lifeAndHealthGroup.toLocaleString("th-TH")} บาท`
    );
  }
  recordDeduction("healthInsurance", "ประกันสุขภาพตนเอง", healthClaimed, healthApplied);
  recordDeduction("lifeInsurance", "ประกันชีวิต", lifeClaimed, lifeApplied);

  const parentHealthClaimed = clampNonNegative(d.parentHealthInsurance);
  const parentHealthApplied = Math.min(
    parentHealthClaimed,
    caps.parentHealthInsurance
  );
  recordDeduction(
    "parentHealthInsurance",
    "ประกันสุขภาพบิดามารดา",
    parentHealthClaimed,
    parentHealthApplied
  );

  const spouseLifeClaimed = clampNonNegative(d.spouseLifeInsurance);
  const spouseLifeApplied = Math.min(
    spouseLifeClaimed,
    caps.spouseLifeInsurance
  );
  recordDeduction(
    "spouseLifeInsurance",
    "ประกันชีวิตคู่สมรส",
    spouseLifeClaimed,
    spouseLifeApplied
  );

  // 3. Retirement Group (shared cap <= 500,000)
  const pvdClaimed = clampNonNegative(d.pvdOrGpf);
  const annuityClaimed = clampNonNegative(d.annuityInsurance);
  const rmfClaimed = clampNonNegative(d.rmf);
  const nsfClaimed = clampNonNegative(d.nsf);

  const pvdIndiv = Math.min(
    pvdClaimed,
    roundBaht(totalIncome * caps.pvdOrGpfRate),
    caps.pvdOrGpfMax
  );
  const annuityIndiv = Math.min(
    annuityClaimed,
    roundBaht(totalIncome * caps.annuityRate),
    caps.annuityMax
  );
  const rmfIndiv = Math.min(
    rmfClaimed,
    roundBaht(totalIncome * caps.rmfRate),
    caps.rmfMax
  );
  const nsfIndiv = Math.min(nsfClaimed, caps.nsfMax);

  let retirementRemaining = caps.retirementGroup;
  const allocateRetirement = (amount: number): number => {
    const used = Math.min(amount, retirementRemaining);
    retirementRemaining = roundBaht(Math.max(0, retirementRemaining - used));
    return roundBaht(used);
  };

  const pvdApplied = allocateRetirement(pvdIndiv);
  const nsfApplied = allocateRetirement(nsfIndiv);
  const annuityApplied = allocateRetirement(annuityIndiv);
  const rmfApplied = allocateRetirement(rmfIndiv);

  if (pvdIndiv + nsfIndiv + annuityIndiv + rmfIndiv > caps.retirementGroup) {
    warnings.push(
      `กลุ่มลดหย่อนเพื่อการเกษียณ (PVD/กบข., ประกันบำนาญ, RMF, กอช.) รวมกันชนเพดาน ${caps.retirementGroup.toLocaleString("th-TH")} บาท`
    );
  }

  recordDeduction("pvdOrGpf", "กองทุนสำรองเลี้ยงชีพ / กบข.", pvdClaimed, pvdApplied);
  recordDeduction("annuityInsurance", "ประกันชีวิตแบบบำนาญ", annuityClaimed, annuityApplied);
  recordDeduction("rmf", "กองทุน RMF", rmfClaimed, rmfApplied);
  recordDeduction("nsf", "กองทุนการออมแห่งชาติ (กอช.)", nsfClaimed, nsfApplied);

  // 4. Sustainability & Government Measures (2569)
  const thaiEsgClaimed = clampNonNegative(d.thaiEsgAndEsgxNew);
  const thaiEsgMaxByIncome = roundBaht(totalIncome * caps.thaiEsgRate);
  const thaiEsgApplied = Math.min(
    thaiEsgClaimed,
    thaiEsgMaxByIncome,
    caps.thaiEsgGroup
  );
  if (thaiEsgClaimed > thaiEsgApplied && thaiEsgClaimed > 0) {
    warnings.push(
      `Thai ESG / Thai ESGX (เงินใหม่) ลดหย่อนได้ไม่เกิน 30% ของเงินได้พึงประเมิน และสูงสุด ${caps.thaiEsgGroup.toLocaleString("th-TH")} บาท (แยกวงเงินจากกลุ่มเกษียณ 500,000 บาท)`
    );
  }
  recordDeduction(
    "thaiEsgAndEsgxNew",
    "Thai ESG / Thai ESGX (เงินใหม่)",
    thaiEsgClaimed,
    thaiEsgApplied
  );

  const thaiEsgxLtfClaimed = clampNonNegative(d.thaiEsgxFromLtf);
  const thaiEsgxLtfApplied = Math.min(thaiEsgxLtfClaimed, caps.thaiEsgxFromLtf);
  recordDeduction(
    "thaiEsgxFromLtf",
    "Thai ESGX (สับเปลี่ยนจาก LTF)",
    thaiEsgxLtfClaimed,
    thaiEsgxLtfApplied
  );

  const homeLoanClaimed = clampNonNegative(d.homeLoanInterest);
  const homeLoanApplied = Math.min(homeLoanClaimed, caps.homeLoanInterest);
  recordDeduction(
    "homeLoanInterest",
    "ดอกเบี้ยที่อยู่อาศัย",
    homeLoanClaimed,
    homeLoanApplied
  );

  const solarClaimed = clampNonNegative(d.solarRooftop);
  const solarApplied = Math.min(solarClaimed, caps.solarRooftop);
  recordDeduction(
    "solarRooftop",
    "ติดตั้ง Solar Rooftop (2569–2571)",
    solarClaimed,
    solarApplied
  );

  const visualArtClaimed = clampNonNegative(d.visualArtPurchase);
  const visualArtApplied = Math.min(visualArtClaimed, caps.visualArtPurchase);
  recordDeduction(
    "visualArtPurchase",
    "ซื้องานศิลปะทัศนศิลป์",
    visualArtClaimed,
    visualArtApplied
  );

  const socialEntClaimed = clampNonNegative(d.socialEnterprise);
  const socialEntApplied = Math.min(socialEntClaimed, caps.socialEnterprise);
  recordDeduction(
    "socialEnterprise",
    "ลงทุนวิสาหกิจเพื่อสังคม",
    socialEntClaimed,
    socialEntApplied
  );

  const politicalClaimed = clampNonNegative(d.politicalDonation);
  const politicalApplied = Math.min(politicalClaimed, caps.politicalDonation);
  recordDeduction(
    "politicalDonation",
    "บริจาคพรรคการเมือง",
    politicalClaimed,
    politicalApplied
  );

  // Sum non-donation deductions
  const deductionsBeforeDonation = roundBaht(
    Object.values(deductionsApplied).reduce((acc, v) => acc + v, 0)
  );

  // 5. Donations (10% of income after expenses and other deductions; 2x first, then 1x)
  const incomeBeforeDonation = Math.max(
    0,
    roundBaht(totalIncome - totalExpense - deductionsBeforeDonation)
  );
  const donationCap = roundBaht(incomeBeforeDonation * caps.donationCapRate);

  const doubleDonationClaimed = clampNonNegative(d.doubleDonation);
  const doubleDonationRaw = roundBaht(doubleDonationClaimed * 2);
  const doubleDonationApplied = Math.min(doubleDonationRaw, donationCap);

  const remainingDonationCap = roundBaht(
    Math.max(0, donationCap - doubleDonationApplied)
  );
  const generalDonationClaimed = clampNonNegative(d.generalDonation);
  const generalDonationApplied = Math.min(
    generalDonationClaimed,
    remainingDonationCap
  );

  if (doubleDonationRaw + generalDonationClaimed > donationCap && (doubleDonationClaimed > 0 || generalDonationClaimed > 0)) {
    warnings.push(
      `เงินบริจาครวมชนเพดาน 10% ของเงินได้หลังหักค่าใช้จ่ายและลดหย่อนอื่น (${donationCap.toLocaleString("th-TH")} บาท)`
    );
  }

  recordDeduction(
    "doubleDonation",
    "เงินบริจาค 2 เท่า (การศึกษา/กีฬา/รพ.รัฐ)",
    doubleDonationRaw,
    doubleDonationApplied
  );
  recordDeduction(
    "generalDonation",
    "เงินบริจาคทั่วไป",
    generalDonationClaimed,
    generalDonationApplied
  );

  const totalDeductions = roundBaht(
    deductionsBeforeDonation + doubleDonationApplied + generalDonationApplied
  );

  // Net taxable income
  const netIncome = roundBaht(
    Math.max(0, totalIncome - totalExpense - totalDeductions)
  );

  // Method 1: Progressive Tax Brackets
  const {
    totalTax: taxByProgressiveMethod,
    marginalRate: marginalTaxBracket,
    breakdown: bracketBreakdown,
  } = computeProgressiveBrackets(netIncome, rules.brackets);

  // Method 2: 0.5% of 40(2)-40(8) when >= 120,000 THB (exempt if <= 5,000 THB)
  let taxByHalfPercentMethod = 0;
  let isHalfPercentExempt = true;
  let finalTaxBeforeWht = taxByProgressiveMethod;
  let usedMethod: "PROGRESSIVE" | "HALF_PERCENT" = "PROGRESSIVE";

  if (otherIncome40_2_to_8 >= rules.halfPercentRule.minOtherIncome) {
    taxByHalfPercentMethod = roundBaht(
      otherIncome40_2_to_8 * rules.halfPercentRule.rate
    );
    if (taxByHalfPercentMethod <= rules.halfPercentRule.exemptionThreshold) {
      isHalfPercentExempt = true;
    } else {
      isHalfPercentExempt = false;
      if (taxByHalfPercentMethod > taxByProgressiveMethod) {
        finalTaxBeforeWht = taxByHalfPercentMethod;
        usedMethod = "HALF_PERCENT";
        warnings.push(
          `เข้าเกณฑ์คำนวณภาษีวิธีที่ 2 (0.5% ของเงินได้ 40(2)–40(8) = ${taxByHalfPercentMethod.toLocaleString("th-TH")} บาท) ซึ่งสูงกว่าวิธีขั้นบันได`
        );
      }
    }
  }

  const taxPayableOrRefund = roundBaht(finalTaxBeforeWht - withholdingTaxTotal);
  const outcome: TaxOutcome =
    taxPayableOrRefund > 0
      ? { type: "PAY_MORE", amount: taxPayableOrRefund }
      : taxPayableOrRefund < 0
      ? { type: "REFUND", amount: Math.abs(taxPayableOrRefund) }
      : { type: "BREAK_EVEN", amount: 0 };

  const effectiveTaxRate =
    totalIncome > 0
      ? Math.round((finalTaxBeforeWht / totalIncome) * 10000) / 10000
      : 0;

  return {
    taxYear: input.taxYear,
    totalIncome,
    totalExpense,
    deductionsApplied,
    deductionDetails,
    totalDeductions,
    netIncome,
    taxByProgressiveMethod,
    taxByHalfPercentMethod,
    isHalfPercentExempt,
    usedMethod,
    finalTaxBeforeWht,
    withholdingTaxTotal,
    taxPayableOrRefund,
    outcome,
    effectiveTaxRate,
    marginalTaxBracket,
    bracketBreakdown,
    warnings,
  };
}

export function compareScenarios(
  baselineInput: TaxInput,
  variants: ScenarioVariant[]
): ScenarioDiffResult {
  const baseline = calculatePersonalTax(baselineInput);

  const comparisons: ScenarioComparisonItem[] = variants.map((variant) => {
    const result = calculatePersonalTax(variant.input);
    const deltaTax = roundBaht(
      result.finalTaxBeforeWht - baseline.finalTaxBeforeWht
    );
    const cashOut = clampNonNegative(variant.cashOut);
    const taxSaved = Math.max(0, -deltaTax);
    const effectiveReturnOnCashOut =
      cashOut > 0 ? Math.round((taxSaved / cashOut) * 10000) / 10000 : null;

    return {
      id: variant.id,
      name: variant.name,
      result,
      deltaTax,
      cashOut,
      lockupLabel: variant.lockupLabel,
      effectiveReturnOnCashOut,
    };
  });

  return { baseline, comparisons };
}
