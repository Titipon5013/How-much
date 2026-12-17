import type { TaxResult } from "@how-much/tax-engine";
import { AlertCircle, ChevronDown, ChevronUp, Receipt } from "lucide-react";
import { useState } from "react";
import { formatBaht, formatPercent } from "../../lib/format";

interface ReceiptCardProps {
  result: TaxResult;
}

export function ReceiptCard({ result }: ReceiptCardProps) {
  const [showBreakdown, setShowBreakdown] = useState(false);

  const isRefund = result.outcome.type === "REFUND";
  const isPayMore = result.outcome.type === "PAY_MORE";

  const headlineColor = isRefund
    ? "text-[#10B981]"
    : isPayMore
    ? "text-[#EF4444]"
    : "text-[#111111]";

  const outcomeBadge = isRefund
    ? { text: "ขอคืนภาษีได้!", bg: "bg-[#10B981] text-white" }
    : isPayMore
    ? { text: "ต้องจ่ายภาษีเพิ่ม", bg: "bg-[#EF4444] text-white" }
    : { text: "ไม่ต้องจ่ายเพิ่ม", bg: "bg-[#111111] text-[#FACC15]" };

  return (
    <aside className="card-primary rounded-2xl p-5">
      {/* Receipt Header */}
      <div className="flex items-center justify-between border-b border-dashed border-[#E4E4E7] pb-3">
        <div className="flex items-center gap-2">
          <Receipt className="h-4 w-4 text-[#111111]" />
          <span className="font-display text-xs font-bold uppercase tracking-wider text-[#52525B]">
            TAX RECEIPT · {result.taxYear}
          </span>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${outcomeBadge.bg}`}
        >
          {outcomeBadge.text}
        </span>
      </div>

      {/* Big HOW MUCH number */}
      <div className="py-5 text-center">
        <p className="text-xs font-medium text-[#52525B]">
          {isRefund
            ? "ยอดเงินภาษีที่คุณมีสิทธิขอคืน"
            : isPayMore
            ? "ยอดภาษีที่ต้องชำระเพิ่มสุทธิ"
            : "ยอดภาษีสุทธิที่ต้องชำระ"}
        </p>
        <div className={`font-num mt-1 text-4xl font-extrabold sm:text-5xl ${headlineColor}`}>
          {isRefund ? "+" : ""}
          {formatBaht(result.outcome.amount)}
        </div>
        {result.withholdingTaxTotal > 0 && (
          <p className="mt-1.5 text-xs text-[#52525B]">
            ภาษีคำนวณได้{" "}
            <span className="font-num font-semibold text-[#111111]">
              {formatBaht(result.finalTaxBeforeWht)}
            </span>{" "}
            หัก ณ ที่จ่ายแล้ว{" "}
            <span className="font-num font-semibold text-[#111111]">
              {formatBaht(result.withholdingTaxTotal)}
            </span>
          </p>
        )}
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 gap-2.5 border-y border-dashed border-[#E4E4E7] py-3.5">
        <div className="rounded-lg bg-[#F7F5F0] p-3">
          <p className="text-[11px] font-medium text-[#52525B]">
            ฐานภาษีสูงสุด (Marginal)
          </p>
          <p className="font-num mt-0.5 text-xl font-bold text-[#111111]">
            {formatPercent(result.marginalTaxBracket)}
          </p>
        </div>
        <div className="rounded-lg bg-[#F7F5F0] p-3">
          <p className="text-[11px] font-medium text-[#52525B]">
            อัตราภาษีจริง (Effective)
          </p>
          <p className="font-num mt-0.5 text-xl font-bold text-[#111111]">
            {formatPercent(result.effectiveTaxRate)}
          </p>
        </div>
      </div>

      {/* Summary Lines */}
      <div className="mt-3.5 space-y-1.5 text-sm">
        <div className="flex justify-between">
          <span className="text-[#52525B]">เงินได้พึงประเมินรวม</span>
          <span className="font-num font-semibold text-[#111111]">
            {formatBaht(result.totalIncome)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#52525B]">หัก ค่าใช้จ่าย</span>
          <span className="font-num font-semibold text-[#111111]">
            -{formatBaht(result.totalExpense)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#52525B]">หัก ค่าลดหย่อนรวม</span>
          <span className="font-num font-semibold text-[#111111]">
            -{formatBaht(result.totalDeductions)}
          </span>
        </div>
        <div className="flex justify-between border-t border-[#E4E4E7] pt-2 font-bold">
          <span className="text-[#111111]">เงินได้สุทธิ</span>
          <span className="font-num text-[#111111]">
            {formatBaht(result.netIncome)}
          </span>
        </div>
      </div>

      {/* Warnings */}
      {result.warnings.length > 0 && (
        <div className="mt-4 space-y-1.5 rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/5 p-3">
          {result.warnings.map((w, idx) => (
            <div key={idx} className="flex items-start gap-2 text-xs text-[#EF4444]">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* Step-by-step Breakdown Accordion */}
      <div className="mt-4">
        <button
          type="button"
          onClick={() => setShowBreakdown((v) => !v)}
          className="flex w-full items-center justify-between rounded-lg border border-[#E4E4E7] bg-[#F7F5F0] px-3.5 py-2.5 text-xs font-bold text-[#111111] transition hover:border-[#111111]"
        >
          <span>ดูวิธีคำนวณทีละขั้น (Breakdown)</span>
          {showBreakdown ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>

        {showBreakdown && (
          <div className="mt-3 space-y-4 rounded-xl border border-[#E4E4E7] bg-[#F7F5F0]/50 p-3.5 text-xs">
            {/* Deductions applied vs claimed */}
            <div>
              <p className="mb-1.5 font-bold text-[#111111]">
                ค่าลดหย่อนที่ใช้ได้จริง vs ที่กรอก
              </p>
              <div className="space-y-1">
                {result.deductionDetails.map((d) => (
                  <div
                    key={d.key}
                    className="flex items-center justify-between gap-2 border-b border-[#E4E4E7]/70 py-1 last:border-0"
                  >
                    <span className="text-[#52525B]">
                      {d.label}
                      {d.isCapped && (
                        <span className="ml-1.5 rounded bg-[#EF4444]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#EF4444]">
                          ชนเพดาน
                        </span>
                      )}
                    </span>
                    <span className="font-num font-semibold text-[#111111]">
                      {formatBaht(d.applied)}
                      {d.isCapped && (
                        <span className="ml-1 text-[10px] font-normal text-[#52525B] line-through">
                          {formatBaht(d.claimed)}
                        </span>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Progressive Brackets */}
            <div>
              <p className="mb-1.5 font-bold text-[#111111]">
                ตารางภาษีขั้นบันได (วิธีที่ 1)
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-[#E4E4E7] text-[11px] text-[#52525B]">
                      <th className="py-1">ช่วงเงินได้สุทธิ</th>
                      <th className="py-1 text-right">อัตรา</th>
                      <th className="py-1 text-right">ภาษี</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.bracketBreakdown
                      .filter((b) => b.taxableAmount > 0 || b.min === 0)
                      .map((b) => (
                        <tr
                          key={b.min}
                          className="border-b border-[#E4E4E7]/60 last:border-0"
                        >
                          <td className="font-num py-1 text-[#52525B]">
                            {b.min.toLocaleString("th-TH")} –{" "}
                            {b.max ? b.max.toLocaleString("th-TH") : "ขึ้นไป"}
                          </td>
                          <td className="font-num py-1 text-right font-semibold text-[#111111]">
                            {formatPercent(b.rate)}
                          </td>
                          <td className="font-num py-1 text-right font-bold text-[#111111]">
                            {formatBaht(b.taxAmount)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Method 2 info */}
            {result.taxByHalfPercentMethod > 0 && (
              <div className="rounded-lg border border-[#E4E4E7] bg-white p-2.5">
                <p className="font-bold text-[#111111]">
                  วิธีที่ 2 (0.5% ของเงินได้ 40(2)–40(8))
                </p>
                <p className="mt-0.5 text-[#52525B]">
                  คำนวณได้{" "}
                  <strong className="font-num text-[#111111]">
                    {formatBaht(result.taxByHalfPercentMethod)}
                  </strong>{" "}
                  {result.isHalfPercentExempt
                    ? "(ไม่เกิน 5,000 บาท จึงได้รับการยกเว้น)"
                    : result.usedMethod === "HALF_PERCENT"
                    ? "(สูงกว่าวิธีขั้นบันได จึงใช้ยอดนี้)"
                    : "(ต่ำกว่าวิธีขั้นบันได จึงใช้วิธีที่ 1)"}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Legal Disclaimer */}
      <p className="mt-4 border-t border-[#E4E4E7] pt-3 text-[11px] leading-relaxed text-[#52525B]">
        เครื่องมือนี้ใช้เพื่อการประมาณการและวางแผนเบื้องต้นเท่านั้น ไม่ใช่คำแนะนำทางภาษีหรือกฎหมายจากผู้สอบบัญชี กรุณาตรวจสอบกับกรมสรรพากรหรือผู้เชี่ยวชาญก่อนยื่นจริง
      </p>
    </aside>
  );
}
