import { calculatePersonalTax } from "@how-much/tax-engine";
import { ArrowLeft, Building2 } from "lucide-react";
import { useMemo, useState } from "react";
import { DeductionsAccordion } from "../components/input/DeductionsAccordion";
import { FirstJobberForm } from "../components/input/FirstJobberForm";
import { IncomeManager } from "../components/input/IncomeManager";
import { NaturalInputBar } from "../components/input/NaturalInputBar";
import { BrandHeader } from "../components/layout/BrandHeader";
import { MobileStickyBar } from "../components/layout/MobileStickyBar";
import { BreakevenModal } from "../components/planning/BreakevenModal";
import { ScenarioDiffPanel } from "../components/planning/ScenarioDiffPanel";
import { ReceiptCard } from "../components/result/ReceiptCard";
import { useTaxStore } from "../store/useTaxStore";

export function TaxCalculatorPage() {
  const {
    state,
    activeTaxInput,
    setExpandedMode,
    updateQuickField,
    updateDeduction,
    setIncomes,
    updateWhatIf,
    applyParsedDraft,
    resetAll,
  } = useTaxStore();

  const [isBreakevenOpen, setIsBreakevenOpen] = useState(false);

  const result = useMemo(
    () => calculatePersonalTax(activeTaxInput),
    [activeTaxInput]
  );

  return (
    <div className="min-h-screen pb-24 lg:pb-12">
      <BrandHeader onReset={resetAll} />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left Column (55% -> 7/12) */}
          <div className="space-y-5 lg:col-span-7">
            <NaturalInputBar onApplyDraft={applyParsedDraft} />

            {!state.isExpandedMode ? (
              <FirstJobberForm
                monthlySalary={state.monthlySalary}
                annualBonus={state.annualBonus}
                quickWithholdingTax={state.quickWithholdingTax}
                deductions={state.deductions}
                onUpdateQuick={updateQuickField}
                onUpdateDeduction={updateDeduction}
                onExpandToLayer2={() => setExpandedMode(true)}
              />
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedMode(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-semibold text-[#52525B] transition hover:border-[#111111] hover:text-[#111111]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>กลับไปโหมดเริ่มต้น (4 ช่อง)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsBreakevenOpen(true)}
                    className="btn-street inline-flex items-center gap-1.5 rounded-lg bg-[#111111] px-3.5 py-1.5 text-xs font-bold text-[#FACC15]"
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    <span>รายได้เท่านี้ควรจดบริษัทไหม?</span>
                  </button>
                </div>

                <IncomeManager incomes={state.incomes} onChange={setIncomes} />

                <DeductionsAccordion
                  deductions={state.deductions}
                  onUpdate={updateDeduction}
                />

                <ScenarioDiffPanel
                  baselineInput={activeTaxInput}
                  baselineResult={result}
                  whatIf={state.whatIf}
                  onUpdateWhatIf={updateWhatIf}
                />
              </>
            )}
          </div>

          {/* Right Column (45% -> 5/12, Sticky) */}
          <div id="receipt-panel" className="lg:sticky lg:top-20 lg:col-span-5">
            <ReceiptCard result={result} />
          </div>
        </div>
      </main>

      <MobileStickyBar result={result} />

      <BreakevenModal
        isOpen={isBreakevenOpen}
        onClose={() => setIsBreakevenOpen(false)}
        existingDeductions={state.deductions}
      />
    </div>
  );
}
