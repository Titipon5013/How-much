import type { DeductionsInput } from "@how-much/tax-engine";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";

interface DeductionsAccordionProps {
  deductions: DeductionsInput;
  onUpdate: <K extends keyof DeductionsInput>(
    key: K,
    value: DeductionsInput[K]
  ) => void;
}

type GroupId = "family" | "insurance" | "retirement" | "esg" | "donation";

function NumberInput({
  label,
  hint,
  value,
  onChange,
  step = 1000,
}: {
  label: string;
  hint?: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
}) {
  return (
    <div>
      <label className="mb-1 flex items-center justify-between gap-2 text-xs font-medium text-[#111111]">
        <span>{label}</span>
        {hint && <span className="text-[11px] text-[#52525B]">{hint}</span>}
      </label>
      <input
        type="number"
        min={0}
        step={step}
        value={value || ""}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value)))}
        placeholder="0"
        className="font-num w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-sm font-bold text-[#111111] focus:border-[#111111] focus:outline-none"
      />
    </div>
  );
}

export function DeductionsAccordion({
  deductions,
  onUpdate,
}: DeductionsAccordionProps) {
  const [openGroups, setOpenGroups] = useState<Record<GroupId, boolean>>({
    family: false,
    insurance: true,
    retirement: false,
    esg: false,
    donation: false,
  });

  const toggle = (id: GroupId) =>
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));

  const groups: Array<{
    id: GroupId;
    title: string;
    subtitle: string;
    content: React.ReactNode;
  }> = [
    {
      id: "family",
      title: "1. ส่วนตัวและครอบครัว",
      subtitle: "ส่วนตัว 60k, คู่สมรส, บุตร, บิดามารดา",
      content: (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-2 rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={deductions.spouseNoIncome}
              onChange={(e) => onUpdate("spouseNoIncome", e.target.checked)}
              className="h-4 w-4 accent-[#111111]"
            />
            <span>คู่สมรสไม่มีเงินได้ (60,000)</span>
          </label>
          <NumberInput
            label="จำนวนบิดามารดา (0–4 คน)"
            hint="คนละ 30,000"
            step={1}
            value={deductions.parentsCount}
            onChange={(v) => onUpdate("parentsCount", Math.min(4, Math.floor(v)))}
          />
          <NumberInput
            label="บุตรทั่วไป (คน)"
            hint="คนละ 30,000"
            step={1}
            value={deductions.childrenRegular}
            onChange={(v) => onUpdate("childrenRegular", Math.floor(v))}
          />
          <NumberInput
            label="บุตรคนที่ 2+ เกิดตั้งแต่ 2561 (คน)"
            hint="คนละ 60,000"
            step={1}
            value={deductions.childrenFrom2561}
            onChange={(v) => onUpdate("childrenFrom2561", Math.floor(v))}
          />
          <NumberInput
            label="ค่าฝากครรภ์และคลอดบุตร"
            hint="สูงสุด 60,000"
            value={deductions.prenatalAndBirth}
            onChange={(v) => onUpdate("prenatalAndBirth", v)}
          />
          <NumberInput
            label="อุปการะผู้พิการ (คน)"
            hint="คนละ 60,000"
            step={1}
            value={deductions.disabledCareCount}
            onChange={(v) => onUpdate("disabledCareCount", Math.floor(v))}
          />
        </div>
      ),
    },
    {
      id: "insurance",
      title: "2. ประกันสังคมและประกันชีวิต/สุขภาพ",
      subtitle: "ประกันสังคม 10,500 · ชีวิต+สุขภาพรวม ≤ 100,000",
      content: (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <NumberInput
            label="ประกันสังคม (ปี 2569)"
            hint="สูงสุด 10,500"
            step={500}
            value={deductions.socialSecurity}
            onChange={(v) => onUpdate("socialSecurity", v)}
          />
          <NumberInput
            label="ประกันสุขภาพตนเอง"
            hint="สูงสุด 25,000"
            value={deductions.healthInsurance}
            onChange={(v) => onUpdate("healthInsurance", v)}
          />
          <NumberInput
            label="ประกันชีวิตทั่วไป"
            hint="รวมสุขภาพ ≤ 100,000"
            value={deductions.lifeInsurance}
            onChange={(v) => onUpdate("lifeInsurance", v)}
          />
          <NumberInput
            label="ประกันสุขภาพบิดามารดา"
            hint="สูงสุด 15,000"
            value={deductions.parentHealthInsurance}
            onChange={(v) => onUpdate("parentHealthInsurance", v)}
          />
          <NumberInput
            label="ประกันชีวิตคู่สมรส"
            hint="สูงสุด 10,000"
            value={deductions.spouseLifeInsurance}
            onChange={(v) => onUpdate("spouseLifeInsurance", v)}
          />
        </div>
      ),
    },
    {
      id: "retirement",
      title: "3. กลุ่มเกษียณ (เพดานรวม ≤ 500,000)",
      subtitle: "PVD/กบข., ประกันบำนาญ, RMF, กอช.",
      content: (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <NumberInput
            label="PVD / กบข."
            hint="≤ 15% / 500,000"
            value={deductions.pvdOrGpf}
            onChange={(v) => onUpdate("pvdOrGpf", v)}
          />
          <NumberInput
            label="ประกันชีวิตแบบบำนาญ"
            hint="≤ 15% / 200,000"
            value={deductions.annuityInsurance}
            onChange={(v) => onUpdate("annuityInsurance", v)}
          />
          <NumberInput
            label="กองทุน RMF"
            hint="≤ 30% / 500,000"
            value={deductions.rmf}
            onChange={(v) => onUpdate("rmf", v)}
          />
          <NumberInput
            label="กองทุนการออมแห่งชาติ (กอช.)"
            hint="สูงสุด 30,000"
            value={deductions.nsf}
            onChange={(v) => onUpdate("nsf", v)}
          />
        </div>
      ),
    },
    {
      id: "esg",
      title: "4. ความยั่งยืน & มาตรการรัฐปี 2569",
      subtitle: "Thai ESG/ESGX แยกวงเงิน 300k · Solar Rooftop 200k",
      content: (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <NumberInput
            label="Thai ESG / Thai ESGX (เงินใหม่)"
            hint="≤ 30% / 300,000"
            value={deductions.thaiEsgAndEsgxNew}
            onChange={(v) => onUpdate("thaiEsgAndEsgxNew", v)}
          />
          <NumberInput
            label="Thai ESGX (สับเปลี่ยนจาก LTF)"
            hint="สูงสุด 50,000/ปี"
            value={deductions.thaiEsgxFromLtf}
            onChange={(v) => onUpdate("thaiEsgxFromLtf", v)}
          />
          <NumberInput
            label="ดอกเบี้ยที่อยู่อาศัย"
            hint="สูงสุด 100,000"
            value={deductions.homeLoanInterest}
            onChange={(v) => onUpdate("homeLoanInterest", v)}
          />
          <NumberInput
            label="ติดตั้ง Solar Rooftop"
            hint="สูงสุด 200,000"
            value={deductions.solarRooftop}
            onChange={(v) => onUpdate("solarRooftop", v)}
          />
          <NumberInput
            label="ซื้องานศิลปะทัศนศิลป์"
            hint="สูงสุด 100,000"
            value={deductions.visualArtPurchase}
            onChange={(v) => onUpdate("visualArtPurchase", v)}
          />
          <NumberInput
            label="วิสาหกิจเพื่อสังคม (SE)"
            hint="สูงสุด 100,000"
            value={deductions.socialEnterprise}
            onChange={(v) => onUpdate("socialEnterprise", v)}
          />
        </div>
      ),
    },
    {
      id: "donation",
      title: "5. เงินบริจาค",
      subtitle: "บริจาค 2 เท่าหักก่อน · เพดานรวม 10% ของเงินได้หลังหักฯ",
      content: (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <NumberInput
            label="บริจาค 2 เท่า (การศึกษา/กีฬา/รพ.รัฐ)"
            hint="ใส่ยอดจ่ายจริง"
            value={deductions.doubleDonation}
            onChange={(v) => onUpdate("doubleDonation", v)}
          />
          <NumberInput
            label="เงินบริจาคทั่วไป (1 เท่า)"
            hint="รวม ≤ 10%"
            value={deductions.generalDonation}
            onChange={(v) => onUpdate("generalDonation", v)}
          />
          <NumberInput
            label="บริจาคพรรคการเมือง"
            hint="สูงสุด 10,000"
            value={deductions.politicalDonation}
            onChange={(v) => onUpdate("politicalDonation", v)}
          />
        </div>
      ),
    },
  ];

  return (
    <section className="rounded-xl border border-[#E4E4E7] bg-white p-5">
      <div className="mb-3">
        <h2 className="text-base font-bold text-[#111111]">
          ค่าลดหย่อนครบทุกหมวด (ปีภาษี 2569)
        </h2>
        <p className="text-xs text-[#52525B]">
          ระบบคำนวณเพดานซ้อนทับอัตโนมัติ (เช่น ชีวิต+สุขภาพ ≤ 100k, เกษียณ ≤ 500k)
        </p>
      </div>

      <div className="space-y-2">
        {groups.map((g) => {
          const isOpen = openGroups[g.id];
          return (
            <div
              key={g.id}
              className="overflow-hidden rounded-xl border border-[#E4E4E7]"
            >
              <button
                type="button"
                onClick={() => toggle(g.id)}
                className="flex w-full items-center justify-between bg-[#F7F5F0]/60 px-4 py-3 text-left transition hover:bg-[#F7F5F0]"
              >
                <div>
                  <p className="text-sm font-bold text-[#111111]">{g.title}</p>
                  <p className="text-[11px] text-[#52525B]">{g.subtitle}</p>
                </div>
                {isOpen ? (
                  <ChevronUp className="h-4 w-4 text-[#111111]" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[#52525B]" />
                )}
              </button>
              {isOpen && <div className="bg-white p-4">{g.content}</div>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
