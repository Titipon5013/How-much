import { RotateCcw } from "lucide-react";

interface BrandHeaderProps {
  onReset: () => void;
}

export function BrandHeader({ onReset }: BrandHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E4E4E7] bg-[#F7F5F0]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-3">
          <img
            src="/logo.png"
            alt="HOW MUCH"
            className="h-12 w-auto object-contain drop-shadow-[0_1px_2px_rgba(17,17,17,0.12)] sm:h-14"
          />

          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-[#111111]/20 bg-white px-2.5 py-0.5 text-xs font-semibold text-[#111111]">
                ปีภาษี 2569
              </span>
            </div>
            <p className="mt-0.5 hidden text-xs text-[#52525B] sm:block">
              คำนวณภาษีเงินได้บุคคลธรรมดา & วางแผนลดหย่อน
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-medium text-[#52525B] transition hover:border-[#111111] hover:text-[#111111]"
          title="ล้างข้อมูลทั้งหมดกลับเป็นค่าเริ่มต้น"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>รีเซ็ต</span>
        </button>
      </div>
    </header>
  );
}
