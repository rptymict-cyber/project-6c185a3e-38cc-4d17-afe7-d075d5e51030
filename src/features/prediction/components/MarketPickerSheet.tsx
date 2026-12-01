import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { PredictionSheetFrame, SheetPrimaryButton } from "./PredictionSheetFrame";
import type { MarketOption } from "../data/repository";

/** 선택 품목의 crop_market 시장 (market.display_order). 예측 미지원은 선택 제한. 행 선택은 draft만, "적용"에서 저장·닫기, 닫기/취소는 원래 값 유지 */
export function MarketPickerSheet({
  open,
  onOpenChange,
  options,
  cropName,
  value,
  onChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  options: MarketOption[];
  cropName: string | null;
  value: string | null;
  onChange: (id: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(value);
  useEffect(() => {
    if (open) setDraft(value);
  }, [open, value]);
  const draftOk = options.some((o) => o.supported && o.market.market_id === draft);

  return (
    <PredictionSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title="도매시장 선택"
      footer={
        <SheetPrimaryButton disabled={!draftOk} onClick={() => draft && onChange(draft)}>
          적용
        </SheetPrimaryButton>
      }
    >
      <div className="px-4 py-3">
        {!cropName ? (
          <p className="py-8 text-center text-body text-[#868E96]">품목을 먼저 선택해주세요.</p>
        ) : options.length === 0 ? (
          <p className="py-8 text-center text-body text-[#868E96]">{cropName}의 등록 시장이 없어요.</p>
        ) : (
          <ul className="divide-y divide-[#F1F3F5] overflow-hidden rounded-xl border border-[#E9ECEF] bg-white" role="listbox" aria-label="도매시장">
            {options.map(({ market, supported }) => {
              const active = market.market_id === draft;
              return (
                <li key={market.market_id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    aria-disabled={!supported}
                    disabled={!supported}
                    onClick={() => setDraft(market.market_id)}
                    className={cn(
                      "flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left active:bg-[#F8F9FA]",
                      active && "bg-[#F0F9F0]",
                      !supported && "cursor-not-allowed opacity-60",
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className={cn("text-body font-semibold", active ? "text-[#1F5C1F]" : "text-foreground")}>{market.market_name}</div>
                      <div className="text-meta text-[#868E96]">{market.region_name ?? "지역 미제공"}</div>
                    </div>
                    {!supported ? <span className="rounded-full bg-[#F1F3F5] px-2 py-0.5 text-meta font-bold text-[#868E96]">예측 미지원</span> : null}
                    {active && <Check className="h-5 w-5 text-[#3A8A3A]" aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </PredictionSheetFrame>
  );
}
