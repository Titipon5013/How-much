import {
  compareScenarios,
  type ScenarioVariant,
  type TaxInput,
} from "@how-much/tax-engine";
import { useMemo } from "react";
import { formatBaht, formatPercent } from "../../lib/format";
import type { WhatIfState } from "../../store/useTaxStore";

interface ScenarioDiffPanelProps {
  baselineInput: TaxInput;
  whatIf: WhatIfState;
  onUpdateWhatIf: (patch: Partial<WhatIfState>) => void;
}

export function ScenarioDiffPanel({
  baselineInput,
  whatIf,
  onUpdateWhatIf,
}: ScenarioDiffPanelProps) {
  const diff = useMemo(() => {
    const variants: ScenarioVariant[] = [
      {
        id: "sc_esg",
        name: `แผน A: ซื้อ Thai ESG เพิ่ม ${formatBaht(whatIf.thaiEsg)}`,
        cashOut: whatIf.thaiEsg,
        lockupLabel: "ล็อก 5 ปีเต็ม",
        input: {
          ...baselineInput,
          deductions: {
            ...baselineInput.deductions,
            thaiEsgAndEsgxNew:
              baselineInput.deductions.thaiEsgAndEsgxNew + whatIf.thaiEsg,
          },
        },
      },
      {
        id: "sc_rmf",
        name: `แผน B: ซื้อ RMF เพิ่ม ${formatBaht(whatIf.rmf)}`,
        cashOut: whatIf.rmf,
        lockupLabel: "ล็อกถึงอายุ 55 ปี",
        input: {
          ...baselineInput,
          deductions: {
            ...baselineInput.deductions,
            rmf: baselineInput.deductions.rmf + whatIf.rmf,
          },
        },
      },
    ];

    if (whatIf.extraSideIncome > 0 || whatIf.insurance > 0) {
      variants.push({
        id: "sc_custom",
        name: `แผน C: รายได้เสริม +${formatBaht(whatIf.extraSideIncome)} / ประกัน +${formatBaht(whatIf.insurance)}`,
        cashOut: whatIf.insurance,
        lockupLabel:
          whatIf.insurance > 0 ? "สัญญากรมธรรม์ 10 ปี+" : "ไม่มีล็อกเงิน",
        input: {
          ...baselineInput,
          incomes: [
            ...baselineInput.incomes,
            ...(whatIf.extraSideIncome > 0
              ? [
                  {
                    id: "whatif_side",
                    label: "รายได้เสริมจำลอง (40(2))",
                    type: "INCOME_40_2" as const,
                    grossAnnual: whatIf.extraSideIncome,
                    withholdingTax: 0,
                  },
                ]
              : []),
          ],
          deductions: {
            ...baselineInput.deductions,
            lifeInsurance:
              baselineInput.deductions.lifeInsurance + whatIf.insurance,
          },
        },
      });
    }

    return compareScenarios(baselineInput, variants);
  }, [baselineInput, whatIf]);

  return (
    <section className="rounded-xl border border-[#E4E4E7] bg-white p-5">
      <div className="mb-4">
        <span className="inline-block rounded bg-[#111111] px-2 py-0.5 text-[11px] font-bold text-[#FACC15]">
          WHAT-IF & SCENARIO DIFF · 0ms
        </span>
        <h2 className="mt-1 text-base font-bold text-[#111111]">
          ลองเลื่อน Slider เทียบแผนลดหย่อนกับสภาพคล่อง
        </h2>
      </div>

      {/* What-If Sliders */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#E4E4E7] bg-[#F7F5F0]/60 p-4 sm:grid-cols-2">
        <div>
          <div className="mb-1 flex justify-between text-xs font-semibold">
            <span>แผน A: ซื้อ Thai ESG เพิ่ม</span>
            <span className="font-num font-bold">
              {formatBaht(whatIf.thaiEsg)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={300000}
            step={5000}
            value={whatIf.thaiEsg}
            onChange={(e) =>
              onUpdateWhatIf({ thaiEsg: Number(e.target.value) })
            }
            className="gold-slider w-full"
          />
        </div>

        <div>
          <div className="mb-1 flex justify-between text-xs font-semibold">
            <span>แผน B: ซื้อ RMF เพิ่ม</span>
            <span className="font-num font-bold">{formatBaht(whatIf.rmf)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={300000}
            step={5000}
            value={whatIf.rmf}
            onChange={(e) => onUpdateWhatIf({ rmf: Number(e.target.value) })}
            className="gold-slider w-full"
          />
        </div>

        <div>
          <div className="mb-1 flex justify-between text-xs font-semibold">
            <span>จำลองรายได้เสริมเพิ่ม (40(2))</span>
            <span className="font-num font-bold">
              {formatBaht(whatIf.extraSideIncome)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={500000}
            step={10000}
            value={whatIf.extraSideIncome}
            onChange={(e) =>
              onUpdateWhatIf({ extraSideIncome: Number(e.target.value) })
            }
            className="gold-slider w-full"
          />
        </div>

        <div>
          <div className="mb-1 flex justify-between text-xs font-semibold">
            <span>จำลองซื้อประกันชีวิตเพิ่ม</span>
            <span className="font-num font-bold">
              {formatBaht(whatIf.insurance)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100000}
            step={5000}
            value={whatIf.insurance}
            onChange={(e) =>
              onUpdateWhatIf({ insurance: Number(e.target.value) })
            }
            className="gold-slider w-full"
          />
        </div>
      </div>

      {/* Side-by-side Scenario Diff Cards */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {diff.comparisons.map((sc) => {
          const saved = sc.deltaTax < 0;
          const increased = sc.deltaTax > 0;
          return (
            <div
              key={sc.id}
              className="flex flex-col justify-between rounded-xl border border-[#E4E4E7] bg-white p-4"
            >
              <div>
                <p className="text-xs font-bold text-[#111111]">{sc.name}</p>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-[11px] text-[#52525B]">
                    ส่วนต่างภาษี (ΔTax)
                  </span>
                  <span
                    className={`font-num text-xl font-extrabold ${
                      saved
                        ? "text-[#10B981]"
                        : increased
                        ? "text-[#EF4444]"
                        : "text-[#111111]"
                    }`}
                  >
                    {saved
                      ? `ประหยัด ${formatBaht(Math.abs(sc.deltaTax))}`
                      : increased
                      ? `+${formatBaht(sc.deltaTax)}`
                      : "฿0"}
                  </span>
                </div>
              </div>

              <div className="mt-3 space-y-1 border-t border-[#E4E4E7] pt-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#52525B]">
                    เงินสดที่ต้องจ่าย (Cash Out)
                  </span>
                  <span className="font-num font-semibold text-[#111111]">
                    {formatBaht(sc.cashOut)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#52525B]">ระยะเวลาล็อกเงิน</span>
                  <span className="font-semibold text-[#111111]">
                    {sc.lockupLabel}
                  </span>
                </div>
                {sc.effectiveReturnOnCashOut !== null && (
                  <div className="flex justify-between">
                    <span className="text-[#52525B]">
                      คุ้มค่าภาษีต่อเงินจ่าย
                    </span>
                    <span className="font-num font-bold text-[#10B981]">
                      {formatPercent(sc.effectiveReturnOnCashOut)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
