import type { ExpenseMethod, IncomeItem, IncomeType } from "@how-much/tax-engine";
import { Plus, Trash2 } from "lucide-react";
import { INCOME_TYPE_LABELS } from "../../lib/format";

interface IncomeManagerProps {
  incomes: IncomeItem[];
  onChange: (incomes: IncomeItem[]) => void;
}

const ALLOW_ACTUAL_TYPES = new Set<IncomeType>([
  "INCOME_40_3",
  "INCOME_40_5",
  "INCOME_40_6",
  "INCOME_40_7",
  "INCOME_40_8",
]);

export function IncomeManager({ incomes, onChange }: IncomeManagerProps) {
  const handleAdd = () => {
    const newItem: IncomeItem = {
      id: `inc_${Date.now().toString(36)}`,
      label: "รายได้เสริม / ฟรีแลนซ์",
      type: "INCOME_40_2",
      grossAnnual: 0,
      withholdingTax: 0,
      expenseMethod: "LUMP_SUM",
    };
    onChange([...incomes, newItem]);
  };

  const handleUpdate = (index: number, patch: Partial<IncomeItem>) => {
    const next = incomes.map((item, i) =>
      i === index ? { ...item, ...patch } : item
    );
    onChange(next);
  };

  const handleRemove = (index: number) => {
    if (incomes.length <= 1) return;
    onChange(incomes.filter((_, i) => i !== index));
  };

  return (
    <section className="rounded-xl border border-[#E4E4E7] bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-[#111111]">
            รายการรายได้ทั้งหมด (มาตรา 40(1)–40(8))
          </h2>
          <p className="text-xs text-[#52525B]">
            เพิ่มรายได้หลายทาง เลือกวิธีหักค่าใช้จ่ายเหมา หรือหักตามจริงได้
          </p>
        </div>
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex items-center gap-1.5 rounded-lg border-[1.5px] border-[#111111] bg-[#FACC15] px-3 py-1.5 text-xs font-bold text-[#111111] transition hover:bg-[#eab308]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>เพิ่มรายได้</span>
        </button>
      </div>

      <div className="space-y-3">
        {incomes.map((item, idx) => {
          const canChooseActual = ALLOW_ACTUAL_TYPES.has(item.type);
          const method: ExpenseMethod = item.expenseMethod ?? "LUMP_SUM";

          return (
            <div
              key={`${item.id}-${idx}`}
              className="rounded-xl border border-[#E4E4E7] bg-[#F7F5F0]/50 p-3.5"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <label className="mb-1 block text-[11px] font-semibold text-[#52525B]">
                    ชื่อรายการ
                  </label>
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) =>
                      handleUpdate(idx, { label: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-sm font-medium text-[#111111] focus:border-[#111111] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-6">
                  <label className="mb-1 block text-[11px] font-semibold text-[#52525B]">
                    ประเภทเงินได้
                  </label>
                  <select
                    value={item.type}
                    onChange={(e) =>
                      handleUpdate(idx, {
                        type: e.target.value as IncomeType,
                        expenseMethod: "LUMP_SUM",
                      })
                    }
                    className="w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-sm font-medium text-[#111111] focus:border-[#111111] focus:outline-none"
                  >
                    {Object.entries(INCOME_TYPE_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end justify-end sm:col-span-1">
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    disabled={incomes.length <= 1}
                    className="rounded-lg border border-[#E4E4E7] bg-white p-2 text-[#52525B] transition hover:border-[#EF4444] hover:text-[#EF4444] disabled:opacity-40"
                    title="ลบรายการนี้"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="sm:col-span-6">
                  <label className="mb-1 block text-[11px] font-semibold text-[#52525B]">
                    รายได้รวมทั้งปี (บาท)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={item.grossAnnual || ""}
                    onChange={(e) =>
                      handleUpdate(idx, {
                        grossAnnual: Math.max(0, Number(e.target.value)),
                      })
                    }
                    className="font-num w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-sm font-bold text-[#111111] focus:border-[#111111] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-6">
                  <label className="mb-1 block text-[11px] font-semibold text-[#52525B]">
                    ภาษีหัก ณ ที่จ่ายไปแล้ว (บาท)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={item.withholdingTax || ""}
                    onChange={(e) =>
                      handleUpdate(idx, {
                        withholdingTax: Math.max(0, Number(e.target.value)),
                      })
                    }
                    className="font-num w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-sm font-bold text-[#111111] focus:border-[#111111] focus:outline-none"
                  />
                </div>

                {canChooseActual && (
                  <div className="sm:col-span-12">
                    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#E4E4E7] bg-white px-3 py-2">
                      <span className="text-xs font-semibold text-[#52525B]">
                        วิธีหักค่าใช้จ่าย:
                      </span>
                      <div className="flex rounded-md border border-[#E4E4E7] p-0.5 text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdate(idx, { expenseMethod: "LUMP_SUM" })
                          }
                          className={`rounded px-2.5 py-1 font-semibold transition ${
                            method === "LUMP_SUM"
                              ? "bg-[#111111] text-[#FACC15]"
                              : "text-[#52525B]"
                          }`}
                        >
                          หักเหมา
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdate(idx, { expenseMethod: "ACTUAL" })
                          }
                          className={`rounded px-2.5 py-1 font-semibold transition ${
                            method === "ACTUAL"
                              ? "bg-[#111111] text-[#FACC15]"
                              : "text-[#52525B]"
                          }`}
                        >
                          หักตามจริง
                        </button>
                      </div>

                      {method === "ACTUAL" && (
                        <div className="flex flex-1 items-center gap-2">
                          <label className="text-xs text-[#52525B]">
                            ต้นทุนจริง:
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={1000}
                            value={item.actualExpense || ""}
                            onChange={(e) =>
                              handleUpdate(idx, {
                                actualExpense: Math.max(
                                  0,
                                  Number(e.target.value)
                                ),
                              })
                            }
                            placeholder="ระบุต้นทุนจริง"
                            className="font-num w-36 rounded border border-[#E4E4E7] px-2.5 py-1 text-xs font-bold text-[#111111] focus:border-[#111111] focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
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
