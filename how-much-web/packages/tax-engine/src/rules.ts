import rules2569 from "./rules/tax_rules_2569.json";
import type { DeductionsInput, TaxRules, TaxYear } from "./types";

const RULES_MAP: Record<TaxYear, TaxRules> = {
  2569: rules2569 as TaxRules,
};

export const SUPPORTED_TAX_YEARS: readonly TaxYear[] = [2569] as const;

export function getTaxRules(year: number): TaxRules | null {
  if (year in RULES_MAP) {
    return RULES_MAP[year as TaxYear];
  }
  return null;
}

export function createDefaultDeductions(
  overrides: Partial<DeductionsInput> = {}
): DeductionsInput {
  return {
    personal: true,
    spouseNoIncome: false,
    childrenRegular: 0,
    childrenFrom2561: 0,
    prenatalAndBirth: 0,
    parentsCount: 0,
    disabledCareCount: 0,
    socialSecurity: 0,
    lifeInsurance: 0,
    healthInsurance: 0,
    parentHealthInsurance: 0,
    spouseLifeInsurance: 0,
    pvdOrGpf: 0,
    annuityInsurance: 0,
    rmf: 0,
    nsf: 0,
    thaiEsgAndEsgxNew: 0,
    thaiEsgxFromLtf: 0,
    homeLoanInterest: 0,
    solarRooftop: 0,
    visualArtPurchase: 0,
    socialEnterprise: 0,
    generalDonation: 0,
    doubleDonation: 0,
    politicalDonation: 0,
    ...overrides,
  };
}
