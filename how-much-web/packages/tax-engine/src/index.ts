import { calculatePersonalTax, compareScenarios } from "./calculate";
import { estimateBreakeven } from "./breakeven";
import type { TaxEngine } from "./types";

export * from "./types";
export {
  SUPPORTED_TAX_YEARS,
  createDefaultDeductions,
  getTaxRules,
} from "./rules";
export {
  calculatePersonalTax,
  compareScenarios,
  computeProgressiveBrackets,
  roundBaht,
} from "./calculate";
export { estimateBreakeven } from "./breakeven";

export const taxEngine: TaxEngine = {
  calculatePersonalTax,
  compareScenarios,
  estimateBreakeven,
};
