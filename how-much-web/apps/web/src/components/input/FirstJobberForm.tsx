import type { DeductionsInput } from "@how-much/tax-engine";
import { ArrowRight, Sliders } from "lucide-react";
import { formatBaht } from "../../lib/format";

interface FirstJobberFormProps {
  monthlySalary: number;
  annualBonus: number;
  quickWithholdingTax: number;
  deductions: DeductionsInput;
  onUpdateQuick: (
    field: "monthlySalary" | "annualBonus" | "quickWithholdingTax",
    value: number
  ) => void;
  onUpdateDeduction: <K extends keyof DeductionsInput>(
    key: K,
    value: DeductionsInput[K]
  ) => void;
  onExpandToLayer2: () => void;
}

export function FirstJobberForm({
  monthlySalary,
  annualBonus,
  quickWithholdingTax,
  deductions,
  onUpdateQuick,
  onUpdateDeduction,
  onExpandToLayer2,
}: FirstJobberFormProps) {
  return (
    <section className="rounded-xl border border-[#E4E4E7] bg-white p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <span className="inline-block rounded bg-[#FACC15] px-2 py-0.5 text-[11px] font-bold text-[#111111]">
            โหมดเริ่มต้น (จบไว &lt; 60 วิ)
          </span>
          <h2 className="mt-1 text-lg font-bold text-[#111111]">
            กรอกแค่ 4 ช่องหลัก รู้ยอดภาษีทันที
          </h2>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Field 1: Monthly Salary */}
        <div>
          <label className="mb-1 flex items-center justify-between text-sm font-medium text-[#111111]">
            <span>1. เงินเดือนต่อเดือน</span>
            <span className="font-num text-xs text-[#52525B]">
              ทั้งปี {formatBaht(monthlySalary * 12)}
            </span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-num text-sm font-bold text-[#52525B]">
              ฿
            </span>
            <input
              type="number"
              min={0}
              step={1000}
              value={monthlySalary || ""}
              onChange={(e) =>
                onUpdateQuick("monthlySalary", Number(e.target.value))
              }
              className="font-num w-full rounded-lg border border-[#E4E4E7] bg-white py-2.5 pl-8 pr-3 text-base font-bold text-[#111111] focus:border-[#111111] focus:outline-none"
              placeholder="28000"
            />
          </div>
        </div>

        {/* Field 2: Annual Bonus */}
        <div>
          <label className="mb-1 flex items-center justify-between text-sm font-medium text-[#111111]">
            <span>2. โบนัสทั้งปี</span>
            <span className="text-xs text-[#52525B]">ไม่มีใส่ 0</span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-num text-sm font-bold text-[#52525B]">
              ฿
            </span>
            <input
              type="number"
              min={0}
              step={1000}
              value={annualBonus || ""}
              onChange={(e) =>
                onUpdateQuick("annualBonus", Number(e.target.value))
              }
              className="font-num w-full rounded-lg border border-[#E4E4E7] bg-white py-2.5 pl-8 pr-3 text-base font-bold text-[#111111] focus:border-[#111111] focus:outline-none"
              placeholder="0"
            />
          </div>
        </div>

        {/* Field 3: Social Security */}
        <div>
          <label className="mb-1 flex items-center justify-between text-sm font-medium text-[#111111]">
            <span>3. ประกันสังคมทั้งปี</span>
            <button
              type="button"
              onClick={() => onUpdateDeduction("socialSecurity", 10500)}
              className="rounded bg-[#F7F5F0] px-2 py-0.5 text-[11px] font-semibold text-[#111111] hover:bg-[#FACC15]"
            >
              เต็มสิทธิ 10,500
            </button>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-num text-sm font-bold text-[#52525B]">
              ฿
            </span>
            <input
              type="number"
              min={0}
              max={10500}
              step={500}
              value={deductions.socialSecurity || ""}
              onChange={(e) =>
                onUpdateDeduction("socialSecurity", Number(e.target.value))
              }
              className="font-num w-full rounded-lg border border-[#E4E4E7] bg-white py-2.5 pl-8 pr-3 text-base font-bold text-[#111111] focus:border-[#111111] focus:outline-none"
              placeholder="10500"
            />
          </div>
          <p className="mt-1 text-[11px] text-[#52525B]">
            ปีภาษี 2569 เพดานสูงสุด 10,500 บาท (875 บาท/เดือน)
          </p>
        </div>

        {/* Field 4: Basic extra deduction / WHT */}
        <div>
          <label className="mb-1 flex items-center justify-between text-sm font-medium text-[#111111]">
            <span>4. ประกันสุขภาพตนเอง (ถ้ามี)</span>
            <span className="text-xs text-[#52525B]">สูงสุด 25,000</span>
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-num text-sm font-bold text-[#52525B]">
              ฿
            </span>
            <input
              type="number"
              min={0}
              step={1000}
              value={deductions.healthInsurance || ""}
              onChange={(e) =>
                onUpdateDeduction("healthInsurance", Number(e.target.value))
              }
              className="font-num w-full rounded-lg border border-[#E4E4E7] bg-white py-2.5 pl-8 pr-3 text-base font-bold text-[#111111] focus:border-[#111111] focus:outline-none"
              placeholder="0"
            />
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 text-xs">
            <span className="text-[#52525B]">ภาษีหัก ณ ที่จ่ายไปแล้ว:</span>
            <input
              type="number"
              min={0}
              step={500}
              value={quickWithholdingTax || ""}
              onChange={(e) =>
                onUpdateQuick("quickWithholdingTax", Number(e.target.value))
              }
              className="font-num w-28 rounded border border-[#E4E4E7] px-2 py-1 text-right font-semibold text-[#111111] focus:border-[#111111] focus:outline-none"
              placeholder="0"
            />
          </div>
        </div>
      </div>

      {/* Prominent CTA to Layer 2 */}
      <div className="mt-6 border-t border-[#E4E4E7] pt-4">
        <button
          type="button"
          onClick={onExpandToLayer2}
          className="btn-street flex w-full items-center justify-between rounded-xl bg-[#FACC15] px-4 py-3.5 text-left text-sm font-bold text-[#111111]"
        >
          <span className="flex items-center gap-2.5">
            <Sliders className="h-4 w-4 shrink-0" />
            <span>มีรายได้เสริม / ขายของ / ลองวางแผนเทียบลดหย่อน</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0" />
        </button>
      </div>
    </section>
  );
}
