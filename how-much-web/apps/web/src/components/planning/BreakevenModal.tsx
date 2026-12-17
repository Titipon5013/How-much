import { estimateBreakeven, type DeductionsInput } from "@how-much/tax-engine";
import { AlertTriangle, Building2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { formatBaht, formatPercent } from "../../lib/format";

interface BreakevenModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingDeductions: DeductionsInput;
}

export function BreakevenModal({
  isOpen,
  onClose,
  existingDeductions,
}: BreakevenModalProps) {
  const [annualRevenue, setAnnualRevenue] = useState(2400000);
  const [actualAnnualCost, setActualAnnualCost] = useState(1200000);
  const [directorAnnualSalary, setDirectorAnnualSalary] = useState(480000);

  const result = useMemo(
    () =>
      estimateBreakeven({
        taxYear: 2569,
        annualRevenue,
        actualAnnualCost,
        directorAnnualSalary,
        existingPersonalDeductions: existingDeductions,
      }),
    [annualRevenue, actualAnnualCost, directorAnnualSalary, existingDeductions]
  );

  if (!isOpen) return null;

  const options = [
    {
      key: "INDIVIDUAL_LUMP_SUM" as const,
      data: result.individualLumpSum,
    },
    {
      key: "INDIVIDUAL_ACTUAL" as const,
      data: result.individualActual,
    },
    {
      key: "SME_COMPANY" as const,
      data: result.smeCompany,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/60 p-4 backdrop-blur-xs">
      <div className="card-primary max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-[#E4E4E7] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#111111] text-[#FACC15]">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#111111]">
                รายได้เท่านี้ ควรจดบริษัท (SME) ไหม?
              </h2>
              <p className="text-xs text-[#52525B]">
                ตัวเช็กจุดคุ้มทุนเบื้องต้น: บุคคลธรรมดา 40(8) vs นิติบุคคล SME
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#E4E4E7] p-1.5 text-[#52525B] hover:border-[#111111] hover:text-[#111111]"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 3 Inputs */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#111111]">
              1. รายได้ธุรกิจรวมทั้งปี
            </label>
            <input
              type="number"
              min={0}
              step={50000}
              value={annualRevenue || ""}
              onChange={(e) =>
                setAnnualRevenue(Math.max(0, Number(e.target.value)))
              }
              className="font-num w-full rounded-lg border border-[#E4E4E7] px-3 py-2 text-sm font-bold focus:border-[#111111] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#111111]">
              2. ต้นทุนจริงประมาณการ/ปี
            </label>
            <input
              type="number"
              min={0}
              step={50000}
              value={actualAnnualCost || ""}
              onChange={(e) =>
                setActualAnnualCost(Math.max(0, Number(e.target.value)))
              }
              className="font-num w-full rounded-lg border border-[#E4E4E7] px-3 py-2 text-sm font-bold focus:border-[#111111] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#111111]">
              3. เงินเดือนกรรมการที่อยากรับ/ปี
            </label>
            <input
              type="number"
              min={0}
              step={20000}
              value={directorAnnualSalary || ""}
              onChange={(e) =>
                setDirectorAnnualSalary(Math.max(0, Number(e.target.value)))
              }
              className="font-num w-full rounded-lg border border-[#E4E4E7] px-3 py-2 text-sm font-bold focus:border-[#111111] focus:outline-none"
            />
          </div>
        </div>

        {/* VAT 1.8M Alert */}
        {(result.isOverVatThreshold || result.isNearVatThreshold) && (
          <div
            className={`mt-4 flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
              result.isOverVatThreshold
                ? "border-[#EF4444] bg-[#EF4444]/10 text-[#EF4444]"
                : "border-[#FACC15] bg-[#FACC15]/20 text-[#111111]"
            }`}
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-bold">
                {result.isOverVatThreshold
                  ? `รายได้เกินเกณฑ์จดทะเบียนภาษีมูลค่าเพิ่ม (VAT 1.8 ล้านบาท/ปี)`
                  : `รายได้เข้าใกล้เกณฑ์จดทะเบียน VAT (1.8 ล้านบาท/ปี)`}
              </p>
              <p className="mt-0.5 text-[#52525B]">
                ไม่ว่าจะทำในนามบุคคลธรรมดาหรือบริษัท หากรายได้จากการขายสินค้า/บริการเกิน 1,800,000 บาท/ปี ต้องยื่นจดทะเบียน VAT ภายใน 30 วัน
              </p>
            </div>
          </div>
        )}

        {/* 3-Way Comparison Cards */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {options.map(({ key, data }) => {
            const isBest = result.recommendedOption === key;
            return (
              <div
                key={key}
                className={`flex flex-col justify-between rounded-xl border p-4 ${
                  isBest
                    ? "border-[1.5px] border-[#111111] bg-[#FACC15]/15"
                    : "border-[#E4E4E7] bg-white"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-[#111111]">
                      {data.label}
                    </span>
                    {isBest && (
                      <span className="rounded bg-[#111111] px-1.5 py-0.5 text-[10px] font-bold text-[#FACC15]">
                        ภาษีต่ำสุด
                      </span>
                    )}
                  </div>
                  <p className="font-num mt-3 text-2xl font-extrabold text-[#111111]">
                    {formatBaht(data.totalTax)}
                  </p>
                  <p className="text-[11px] text-[#52525B]">
                    อัตราภาษีต่อรายได้{" "}
                    <strong className="font-num">
                      {formatPercent(data.effectiveTaxRate)}
                    </strong>
                  </p>
                </div>

                <ul className="mt-3 space-y-1 border-t border-[#E4E4E7] pt-2.5 text-[11px] text-[#52525B]">
                  {data.notes.map((n, idx) => (
                    <li key={idx}>• {n}</li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Summary & Disclaimer */}
        <div className="mt-4 rounded-xl border border-[#E4E4E7] bg-[#F7F5F0] p-3.5 text-xs">
          <p className="font-bold text-[#111111]">
            {result.taxSavingsVsBestIndividual > 0
              ? `จดบริษัท SME ประหยัดภาษีประมาณ ${formatBaht(result.taxSavingsVsBestIndividual)}/ปี เมื่อเทียบกับแบบบุคคลธรรมดาที่ดีที่สุด`
              : `ณ ตัวเลขนี้ บุคคลธรรมดายังเสียภาษีน้อยกว่าหรือใกล้เคียงกับบริษัท SME`}
          </p>
          <p className="mt-1.5 leading-relaxed text-[#52525B]">
            <strong>หมายเหตุสำคัญ:</strong> {result.disclaimer}
          </p>
        </div>
      </div>
    </div>
  );
}
