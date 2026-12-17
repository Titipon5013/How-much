interface CurrencyInputProps {
  label: string;
  hint?: string;
  value: number;
  onChange: (value: number) => void;
  step?: number;
  max?: number;
  placeholder?: string;
}

export function CurrencyInput({
  label,
  hint,
  value,
  onChange,
  step = 1000,
  max,
  placeholder = "0",
}: CurrencyInputProps) {
  return (
    <div>
      <label className="mb-1 flex items-center justify-between gap-2 text-xs font-medium text-[#111111]">
        <span>{label}</span>
        {hint && <span className="text-[11px] text-[#52525B]">{hint}</span>}
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-num text-sm font-bold text-[#52525B]">
          ฿
        </span>
        <input
          type="number"
          min={0}
          max={max}
          step={step}
          value={value || ""}
          onChange={(e) => onChange(Math.max(0, Number(e.target.value)))}
          placeholder={placeholder}
          className="font-num w-full rounded-lg border border-[#E4E4E7] bg-white py-2 pl-8 pr-3 text-sm font-bold text-[#111111] focus:border-[#111111] focus:outline-none"
        />
      </div>
    </div>
  );
}
