import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { PredictionSheetFrame } from "./PredictionSheetFrame";
import type { MarketOption } from "../data/repository";

const MAX = 2;

/** 비교할 도매시장 (지원 시장 1~2곳). 행 선택은 draft만 바꾸고 "적용"에서 저장, "현재 시장으로"는 상단 시장 비교로 되돌린다 */
export function CompareMarketsSheet({
  open,
  onOpenChange,
  options,
  value,
  onChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  options: MarketOption[];
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const [draft, setDraft] = useState<string[]>(value);
  const [limitHit, setLimitHit] = useState(false);
  useEffect(() => {
    if (open) {
      setDraft(value);
      setLimitHit(false);
    }
  }, [open, value]);
  const toggle = (id: string) => {
    if (draft.includes(id)) {
      setDraft(draft.filter((d) => d !== id));
      setLimitHit(false);
    } else if (draft.length >= MAX) setLimitHit(true);
    else setDraft([...draft, id]);
  };

  return (
    <PredictionSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title="비교할 도매시장 선택"
      footer={
        <div className="grid grid-cols-[1fr_2fr] gap-2">
          <button
            type="button"
            onClick={() => onChange([])}
            className="grid h-12 place-items-center rounded-xl border border-[#DEE2E6] bg-white text-body font-bold text-[#495057] active:bg-[#F8F9FA]"
          >
            현재 시장으로
          </button>
          <button
            type="button"
            onClick={() => onChange(draft)}
            className="grid h-12 place-items-center rounded-xl bg-[#3A8A3A] text-body font-bold text-white active:bg-[#2F6F2F]"
          >
            적용
          </button>
        </div>
      }
    >
      <div className="px-4 py-3">
        <p className={cn("mb-2 text-meta", limitHit ? "font-bold text-[#E8590C]" : "text-[#868E96]")} role={limitHit ? "alert" : undefined}>
          최대 2곳을 비교할 수 있어요
        </p>
        <ul className="divide-y divide-[#F1F3F5] overflow-hidden rounded-xl border border-[#E9ECEF] bg-white">
          {options.map(({ market, supported }) => {
            const on = draft.includes(market.market_id);
            return (
              <li key={market.market_id}>
                <button
                  type="button"
                  onClick={() => supported && toggle(market.market_id)}
                  aria-pressed={on}
                  disabled={!supported}
                  className={cn(
                    "flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left active:bg-[#F8F9FA]",
                    on && "bg-[#F0F9F0]",
                    (!supported || (!on && draft.length >= MAX)) && "opacity-50",
                  )}
                >
                  <span className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-md border", on ? "border-[#3A8A3A] bg-[#3A8A3A] text-white" : "border-[#CED4DA] bg-white")}>
                    {on && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className={cn("text-body font-semibold", on ? "text-[#1F5C1F]" : "text-foreground")}>{market.market_name}</div>
                    <div className="text-meta text-[#868E96]">{market.region_name ?? "지역 미제공"}</div>
                  </div>
                  {!supported ? <span className="rounded-full bg-[#F1F3F5] px-2 py-0.5 text-meta font-bold text-[#868E96]">예측 미지원</span> : null}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </PredictionSheetFrame>
  );
}
