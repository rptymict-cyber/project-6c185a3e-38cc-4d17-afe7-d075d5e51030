import { useEffect, useId, useState } from "react";
import { cn } from "@/lib/utils";
import { formatKgPrice, validateQuantityKg } from "../data/calc";
import { PredictionSheetFrame, SheetPrimaryButton } from "./PredictionSheetFrame";

const PRESETS = [10, 50, 100, 200, 500, 1000];

/** 출하량(매입량) — kg 입력만, 0 초과 1,000,000kg 이하, 소수 첫째 자리까지 */
export function QuantityPickerSheet({
  open,
  onOpenChange,
  value,
  heading,
  notice,
  onChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  value: number | null;
  heading: string;
  notice?: string | null;
  onChange: (kg: number) => void;
}) {
  const [text, setText] = useState("");
  const id = useId();
  useEffect(() => {
    if (open) setText(value != null ? String(value) : "");
  }, [open, value]);
  const check = validateQuantityKg(text);
  const apply = () => check.ok && onChange(check.value);

  return (
    <PredictionSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title={`${heading} 입력`}
      footer={
        <SheetPrimaryButton disabled={!check.ok} onClick={apply}>
          적용
        </SheetPrimaryButton>
      }
    >
      <div className="px-5 pb-4 pt-2">
        {notice ? <p className="mb-3 rounded-lg bg-[#FFF4E6] px-3 py-2 text-meta font-semibold text-[#B35C00]">{notice}</p> : null}
        <label htmlFor={id} className="mb-1.5 block text-meta font-semibold text-[#495057]">
          {heading} (kg)
        </label>
        <div className="flex items-center gap-3">
          <input
            id={id}
            type="text"
            inputMode="decimal"
            value={text}
            placeholder="직접 입력"
            aria-invalid={!check.ok}
            aria-describedby={`${id}-err`}
            onChange={(e) => setText(e.target.value.replace(/[^\d.\-,]/g, "").slice(0, 12))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                apply();
              }
            }}
            className={cn(
              "h-14 min-w-0 flex-1 rounded-xl border bg-white px-4 text-heading font-black tabular-nums text-foreground outline-none placeholder:text-body-lg placeholder:font-bold placeholder:text-[#ADB5BD]",
              check.ok || !text ? "border-[#E9ECEF] focus:border-[#3A8A3A]" : "border-[#E03B3B]",
            )}
          />
          <span className="shrink-0 text-body font-bold text-foreground">kg</span>
        </div>
        <p id={`${id}-err`} className="mt-1.5 min-h-5 text-meta font-semibold text-[#E03B3B]" role={check.ok ? undefined : "alert"}>
          {check.ok ? "" : check.error}
        </p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setText(String(p))}
              className={cn(
                "h-10 rounded-full border text-caption font-semibold",
                check.ok && check.value === p ? "border-[#3A8A3A] bg-[#F0F9F0] text-[#1F5C1F]" : "border-[#E9ECEF] bg-white text-[#495057]",
              )}
            >
              {formatKgPrice(p)}kg
            </button>
          ))}
        </div>
      </div>
    </PredictionSheetFrame>
  );
}
