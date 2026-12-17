import {
  createDefaultDeductions,
  type DeductionsInput,
  type IncomeItem,
  type TaxInput,
} from "@how-much/tax-engine";
import { useEffect, useState } from "react";

const STORAGE_KEY = "how_much_tax_draft_v1";

export interface WhatIfState {
  extraSideIncome: number;
  thaiEsg: number;
  rmf: number;
  insurance: number;
}

export interface StoredTaxState {
  isExpandedMode: boolean;
  monthlySalary: number;
  annualBonus: number;
  quickWithholdingTax: number;
  incomes: IncomeItem[];
  deductions: DeductionsInput;
  whatIf: WhatIfState;
}

export function createInitialState(): StoredTaxState {
  return {
    isExpandedMode: false,
    monthlySalary: 28000,
    annualBonus: 28000,
    quickWithholdingTax: 0,
    incomes: [
      {
        id: "inc_salary",
        label: "เงินเดือนประจำ",
        type: "INCOME_40_1",
        grossAnnual: 28000 * 12,
        withholdingTax: 0,
      },
      {
        id: "inc_bonus",
        label: "โบนัสทั้งปี",
        type: "INCOME_40_1",
        grossAnnual: 28000,
        withholdingTax: 0,
      },
    ],
    deductions: createDefaultDeductions({
      socialSecurity: 10500,
    }),
    whatIf: {
      extraSideIncome: 0,
      thaiEsg: 30000,
      rmf: 50000,
      insurance: 0,
    },
  };
}

function loadFromStorage(): StoredTaxState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<StoredTaxState>;
    const defaults = createInitialState();
    return {
      ...defaults,
      ...parsed,
      deductions: createDefaultDeductions(parsed.deductions),
      whatIf: { ...defaults.whatIf, ...(parsed.whatIf ?? {}) },
      incomes:
        Array.isArray(parsed.incomes) && parsed.incomes.length > 0
          ? parsed.incomes
          : defaults.incomes,
    };
  } catch {
    return createInitialState();
  }
}

export function useTaxStore() {
  const [state, setState] = useState<StoredTaxState>(() => loadFromStorage());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  const setExpandedMode = (expanded: boolean) => {
    setState((prev) => {
      if (expanded && !prev.isExpandedMode) {
        // Sync quick form salary/bonus into incomes list if user hasn't customized
        const syncedIncomes: IncomeItem[] = [
          {
            id: "inc_salary",
            label: "เงินเดือนประจำ",
            type: "INCOME_40_1",
            grossAnnual: prev.monthlySalary * 12,
            withholdingTax: prev.quickWithholdingTax,
          },
          ...(prev.annualBonus > 0
            ? [
                {
                  id: "inc_bonus",
                  label: "โบนัสทั้งปี",
                  type: "INCOME_40_1" as const,
                  grossAnnual: prev.annualBonus,
                  withholdingTax: 0,
                },
              ]
            : []),
          ...prev.incomes.filter(
            (i) => i.id !== "inc_salary" && i.id !== "inc_bonus"
          ),
        ];
        return { ...prev, isExpandedMode: true, incomes: syncedIncomes };
      }
      return { ...prev, isExpandedMode: expanded };
    });
  };

  const updateQuickField = (
    field: "monthlySalary" | "annualBonus" | "quickWithholdingTax",
    value: number
  ) => {
    const safe = Math.max(0, Number.isFinite(value) ? value : 0);
    setState((prev) => {
      const next = { ...prev, [field]: safe };
      const updatedIncomes: IncomeItem[] = [
        {
          id: "inc_salary",
          label: "เงินเดือนประจำ",
          type: "INCOME_40_1",
          grossAnnual: next.monthlySalary * 12,
          withholdingTax: next.quickWithholdingTax,
        },
        ...(next.annualBonus > 0
          ? [
              {
                id: "inc_bonus",
                label: "โบนัสทั้งปี",
                type: "INCOME_40_1" as const,
                grossAnnual: next.annualBonus,
                withholdingTax: 0,
              },
            ]
          : []),
      ];
      return { ...next, incomes: updatedIncomes };
    });
  };

  const updateDeduction = <K extends keyof DeductionsInput>(
    key: K,
    value: DeductionsInput[K]
  ) => {
    setState((prev) => ({
      ...prev,
      deductions: {
        ...prev.deductions,
        [key]: value,
      },
    }));
  };

  const setIncomes = (incomes: IncomeItem[]) => {
    setState((prev) => ({ ...prev, incomes }));
  };

  const updateWhatIf = (patch: Partial<WhatIfState>) => {
    setState((prev) => ({
      ...prev,
      whatIf: { ...prev.whatIf, ...patch },
    }));
  };

  const applyParsedDraft = (
    draftIncomes: IncomeItem[],
    draftDeductions: Partial<DeductionsInput>
  ) => {
    setState((prev) => {
      const hasComplexIncome =
        draftIncomes.some((i) => i.type !== "INCOME_40_1") ||
        draftIncomes.length > 2;

      const salaryItem = draftIncomes.find(
        (i) => i.type === "INCOME_40_1" && i.label.includes("เงินเดือน")
      );
      const bonusItem = draftIncomes.find(
        (i) => i.type === "INCOME_40_1" && i.label.includes("โบนัส")
      );
      const totalWht = draftIncomes.reduce((s, i) => s + (i.withholdingTax || 0), 0);

      return {
        ...prev,
        isExpandedMode: hasComplexIncome ? true : prev.isExpandedMode,
        monthlySalary: salaryItem
          ? Math.round(salaryItem.grossAnnual / 12)
          : prev.monthlySalary,
        annualBonus: bonusItem ? bonusItem.grossAnnual : 0,
        quickWithholdingTax: totalWht,
        incomes: draftIncomes.length > 0 ? draftIncomes : prev.incomes,
        deductions: createDefaultDeductions({
          ...prev.deductions,
          ...draftDeductions,
        }),
      };
    });
  };

  const resetAll = () => {
    const fresh = createInitialState();
    setState(fresh);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const activeTaxInput: TaxInput = {
    taxYear: 2569,
    incomes: state.isExpandedMode
      ? state.incomes
      : [
          {
            id: "inc_salary",
            label: "เงินเดือนประจำ",
            type: "INCOME_40_1",
            grossAnnual: state.monthlySalary * 12,
            withholdingTax: state.quickWithholdingTax,
          },
          ...(state.annualBonus > 0
            ? [
                {
                  id: "inc_bonus",
                  label: "โบนัสทั้งปี",
                  type: "INCOME_40_1" as const,
                  grossAnnual: state.annualBonus,
                  withholdingTax: 0,
                },
              ]
            : []),
        ],
    deductions: state.deductions,
  };

  return {
    state,
    activeTaxInput,
    setExpandedMode,
    updateQuickField,
    updateDeduction,
    setIncomes,
    updateWhatIf,
    applyParsedDraft,
    resetAll,
  };
}
