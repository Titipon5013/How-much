import type { DeductionsInput, IncomeItem } from "@how-much/tax-engine";
import { AlertTriangle, Check, Loader2, Sparkles, X } from "lucide-react";
import { useRef, useState } from "react";
import { parseNaturalTaxInput, type ParseResponse } from "../../lib/api";
import { INCOME_TYPE_LABELS, formatBaht } from "../../lib/format";

interface NaturalInputBarProps {
  onApplyDraft: (
    incomes: IncomeItem[],
    deductions: Partial<DeductionsInput>
  ) => void;
}

const EXAMPLE_PROMPTS = [
  "เงินเดือน 28,000 โบนัส 2 เดือน ประกันสังคมเต็ม",
  "เงินเดือน 45,000 ฟรีแลนซ์ 120,000 หัก ณ ที่จ่าย 3% ซื้อประกันสุขภาพ 18,000",
];

export function NaturalInputBar({ onApplyDraft }: NaturalInputBarProps) {
  const [text, setText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingDraft, setPendingDraft] = useState<ParseResponse | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const handleParse = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = text.trim();
    if (trimmed.length < 5) {
      setError("กรุณาพิมพ์รายละเอียดรายได้หรือลดหย่อนอย่างน้อย 5 ตัวอักษร");
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setError(null);
    setPendingDraft(null);

    try {
      const result = await parseNaturalTaxInput(trimmed, 2569, controller.signal);
      setPendingDraft(result);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError(
        err instanceof Error
          ? err.message
          : "ไม่สามารถเชื่อมต่อระบบ AI ได้ กรุณากรอกข้อมูลในฟอร์มด้วยตนเอง"
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmApply = () => {
    if (!pendingDraft) return;
    onApplyDraft(pendingDraft.draft.incomes, pendingDraft.draft.deductions);
    setPendingDraft(null);
  };

  return (
    <section className="rounded-xl border border-[#E4E4E7] bg-white p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-sm font-semibold text-[#111111]">
          <Sparkles className="h-4 w-4 text-[#111111]" />
          <span>พิมพ์ภาษาคนให้ AI ช่วยกรอกฟอร์ม (ทางเลือก)</span>
        </div>
        <span className="rounded bg-[#F7F5F0] px-2 py-0.5 text-[11px] font-medium text-[#52525B]">
          ไม่เก็บข้อมูลรายได้
        </span>
      </div>

      <form onSubmit={handleParse} className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (error) setError(null);
          }}
          placeholder="เช่น เงินเดือน 28,000 โบนัส 2 เดือน ประกันสังคมเต็ม ซื้อประกันสุขภาพ 18,000"
          className="flex-1 rounded-lg border border-[#E4E4E7] bg-[#F7F5F0]/60 px-3.5 py-2.5 text-sm text-[#111111] placeholder:text-[#52525B]/70 focus:border-[#111111] focus:bg-white focus:outline-none"
          disabled={isLoading}
        />
        <button
          type="submit"
          disabled={isLoading || text.trim().length < 5}
          className="btn-street inline-flex items-center justify-center gap-2 rounded-lg bg-[#FACC15] px-4 py-2.5 text-sm font-bold text-[#111111] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>กำลังอ่าน...</span>
            </>
          ) : (
            <span>ดึงข้อมูล</span>
          )}
        </button>
      </form>

      {/* Quick example chips */}
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {EXAMPLE_PROMPTS.map((sample) => (
          <button
            key={sample}
            type="button"
            onClick={() => setText(sample)}
            className="rounded-full border border-[#E4E4E7] bg-[#F7F5F0] px-2.5 py-1 text-[11px] text-[#52525B] transition hover:border-[#111111] hover:text-[#111111]"
          >
            “{sample}”
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/5 p-3 text-xs text-[#EF4444]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">{error}</p>
            <p className="mt-0.5 text-[#52525B]">
              คุณสามารถกรอกตัวเลขในฟอร์มด้านล่างได้ทันที (คำนวณบนเครื่อง 0ms)
            </p>
          </div>
        </div>
      )}

      {/* Mandatory user confirmation preview */}
      {pendingDraft && (
        <div className="mt-3 rounded-xl border-[1.5px] border-[#111111] bg-[#F7F5F0] p-3.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wide text-[#111111]">
              ตรวจสอบข้อมูลที่ AI ดึงมา (กรุณายืนยันก่อนนำไปใช้)
            </p>
            <button
              type="button"
              onClick={() => setPendingDraft(null)}
              className="rounded p-1 text-[#52525B] hover:bg-white hover:text-[#111111]"
              aria-label="ปิดตัวอย่าง"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {pendingDraft.draft.incomes.length > 0 && (
            <div className="mt-2.5 space-y-1.5">
              <p className="text-[11px] font-semibold text-[#52525B]">รายการรายได้ทั้งปี</p>
              {pendingDraft.draft.incomes.map((inc, i) => (
                <div
                  key={`${inc.id}-${i}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-[#111111]">{inc.label}</span>
                    <span className="ml-2 rounded bg-[#F7F5F0] px-1.5 py-0.5 text-[11px] text-[#52525B]">
                      {INCOME_TYPE_LABELS[inc.type] ?? inc.type}
                    </span>
                  </div>
                  <div className="font-num font-bold text-[#111111]">
                    {formatBaht(inc.grossAnnual)}
                    {inc.withholdingTax > 0 && (
                      <span className="ml-2 text-[11px] font-normal text-[#52525B]">
                        (หัก ณ ที่จ่าย {formatBaht(inc.withholdingTax)})
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {Object.keys(pendingDraft.draft.deductions).length > 0 && (
            <div className="mt-2.5">
              <p className="text-[11px] font-semibold text-[#52525B]">ค่าลดหย่อนที่พบ</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {Object.entries(pendingDraft.draft.deductions).map(([k, v]) => (
                  <span
                    key={k}
                    className="rounded-md border border-[#E4E4E7] bg-white px-2 py-1 text-xs font-medium text-[#111111]"
                  >
                    {k}: <strong className="font-num">{typeof v === "number" ? formatBaht(v) : String(v)}</strong>
                  </span>
                ))}
              </div>
            </div>
          )}

          {pendingDraft.uncertainties.length > 0 && (
            <div className="mt-2.5 rounded-lg border border-[#FACC15] bg-[#FACC15]/15 p-2.5">
              <p className="text-[11px] font-bold text-[#111111]">จุดที่ควรตรวจสอบเพิ่มเติม:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-[#52525B]">
                {pendingDraft.uncertainties.map((u, idx) => (
                  <li key={idx}>{u.reason}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setPendingDraft(null)}
              className="rounded-lg border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-semibold text-[#52525B] hover:border-[#111111] hover:text-[#111111]"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={handleConfirmApply}
              className="btn-street inline-flex items-center gap-1.5 rounded-lg bg-[#111111] px-3.5 py-1.5 text-xs font-bold text-[#FACC15]"
            >
              <Check className="h-3.5 w-3.5" />
              <span>ยืนยันและนำไปกรอกในฟอร์ม</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
