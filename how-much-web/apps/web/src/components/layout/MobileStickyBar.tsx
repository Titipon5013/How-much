import type { TaxResult } from "@how-much/tax-engine";
import { formatBaht } from "../../lib/format";

interface MobileStickyBarProps {
  result: TaxResult;
}

export function MobileStickyBar({ result }: MobileStickyBarProps) {
  const isRefund = result.outcome.type === "REFUND";
  const isPayMore = result.outcome.type === "PAY_MORE";

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t-[1.5px] border-[#111111] bg-white px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.08)] lg:hidden">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
        <div>
          <p className="font-display text-[11px] font-bold uppercase tracking-wider text-[#52525B]">
            HOW MUCH ·{" "}
            {isRefund
              ? "ขอคืนได้"
              : isPayMore
              ? "ต้องจ่ายเพิ่ม"
              : "ไม่ต้องจ่ายเพิ่ม"}
          </p>
          <p
            className={`font-num text-2xl font-extrabold leading-tight ${
              isRefund
                ? "text-[#10B981]"
                : isPayMore
                ? "text-[#EF4444]"
                : "text-[#111111]"
            }`}
          >
            {isRefund ? "+" : ""}
            {formatBaht(result.outcome.amount)}
          </p>
        </div>
        <a
          href="#receipt-panel"
          className="btn-street rounded-lg bg-[#FACC15] px-4 py-2 text-xs font-bold text-[#111111]"
        >
          ดูใบเสร็จ & สูตร
        </a>
      </div>
    </div>
  );
}
