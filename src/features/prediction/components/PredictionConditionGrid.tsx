import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Horizon, UiViewpoint } from "../data/contract";
import { HORIZONS } from "../data/contract";

function ConditionCell({
  label,
  value,
  onClick,
  placeholder,
  hint,
  className,
}: {
  label: string;
  value: string;
  onClick: () => void;
  placeholder?: boolean;
  hint?: string | null;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${label}: ${value}. 변경하기`}
      className={cn(
        "flex min-h-16 w-full items-center justify-between gap-2 rounded-xl border border-[#E3E8E5] bg-white px-3.5 py-2.5 text-left active:bg-[#F8F9FA] focus-visible:outline-2 focus-visible:outline-[#2E9E6B]",
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="text-meta font-medium text-[#868E96]">{label}</div>
        <div className={cn("mt-0.5 truncate text-body font-bold", placeholder ? "text-[#ADB5BD]" : "text-foreground")}>
          {value}
        </div>
        {hint ? <div className="mt-0.5 text-meta leading-snug text-[#E8590C]">{hint}</div> : null}
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-[#ADB5BD]" aria-hidden />
    </button>
  );
}

/** 조건: 농민/유통인 → 품목/시장 → 수량 → 기간 (추천 카드보다 먼저 보이게) */
export function PredictionConditionGrid({
  viewpoint,
  onViewpointChange,
  cropLabel,
  marketLabel,
  marketHint,
  quantityLabel,
  quantityHint,
  horizon,
  onHorizonChange,
  onCropClick,
  onMarketClick,
  onQuantityClick,
}: {
  viewpoint: UiViewpoint;
  onViewpointChange: (v: UiViewpoint) => void;
  cropLabel: string | null;
  marketLabel: string | null;
  marketHint?: string | null;
  quantityLabel: string | null;
  quantityHint?: string | null;
  horizon: Horizon;
  onHorizonChange: (h: Horizon) => void;
  onCropClick: () => void;
  onMarketClick: () => void;
  onQuantityClick: () => void;
}) {
  const isFarmer = viewpoint === "farmer";
  return (
    <div>
      <div className="-mx-4 grid grid-cols-2 border-b border-[#E9ECEF] bg-white" role="tablist" aria-label="관점 선택">
        {(
          [
            ["farmer", "농민"],
            ["wholesaler", "유통인"],
          ] as const
        ).map(([v, l]) => {
          const active = viewpoint === v;
          return (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => onViewpointChange(v)}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                  e.preventDefault();
                  onViewpointChange(v === "farmer" ? "wholesaler" : "farmer");
                }
              }}
              className={cn(
                "relative h-12 text-caption focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#2E9E6B]",
                active
                  ? "font-extrabold text-foreground after:absolute after:inset-x-0 after:-bottom-px after:h-[3px] after:bg-primary"
                  : "font-semibold text-[#6C757D]",
              )}
            >
              {l}
            </button>
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <ConditionCell label="품목" value={cropLabel ?? "선택해주세요"} placeholder={!cropLabel} onClick={onCropClick} />
        <ConditionCell
          label="도매시장"
          value={marketLabel ?? "선택해주세요"}
          placeholder={!marketLabel}
          hint={marketHint}
          onClick={onMarketClick}
        />
        <ConditionCell
          className="col-span-2"
          label={isFarmer ? "출하량" : "매입량"}
          value={quantityLabel ?? "수량을 입력해주세요"}
          placeholder={!quantityLabel}
          hint={quantityHint}
          onClick={onQuantityClick}
        />
      </div>

      <div className="mt-3">
        <div className="mb-1 text-meta font-medium text-[#868E96]" id="horizon-label">
          예측 기간
        </div>
        <div className="flex items-center gap-1 rounded-xl bg-[#F4F6F5] p-1" role="tablist" aria-labelledby="horizon-label">
          {HORIZONS.map((d) => {
            const active = horizon === d;
            return (
              <button
                key={d}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onHorizonChange(d)}
                className={cn(
                  "h-11 flex-1 rounded-lg text-caption transition-colors focus-visible:outline-2 focus-visible:outline-[#2E9E6B]",
                  active ? "bg-white font-extrabold text-primary-hover shadow-[inset_0_0_0_1.5px_var(--primary-hover)]" : "font-semibold text-[#495057]",
                )}
              >
                {d}일
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
