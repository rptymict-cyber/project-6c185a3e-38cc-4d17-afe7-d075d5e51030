import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { BottomSheet, useSheetDraft } from "@/components/common/BottomSheet";
import { formatKgPrice, validateQuantityKg } from "../data/calc";
import { HORIZONS, type CropRow, type Horizon } from "../data/contract";
import type { MarketOption } from "../data/repository";
import type { MarketPredictionStatus } from "../data/marketStatus";

const PRESETS = [10, 50, 100, 200, 500, 1000];

export interface ConditionsDraft {
  horizon: Horizon;
  cropId: string | null;
  marketId: string | null;
}

const LABEL = "block text-[14px] font-bold leading-5 text-[#212529]";

function DropdownField({ id, label, value, open, onToggle, children }: { id: string; label: string; value: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${label}: ${value}`}
        onClick={onToggle}
        className={cn(
          "mt-2 flex h-12 w-full items-center justify-between gap-2 rounded-[12px] border bg-[#FFFFFF] px-4 text-left focus-visible:outline-2 focus-visible:outline-[#2E7A2E]",
          open ? "border-[#2E7A2E]" : "border-[#CED4DA]",
        )}
      >
        <span className="min-w-0 flex-1 truncate text-[16px] font-bold leading-6 text-[#212529]">{value}</span>
        <ChevronDown aria-hidden className={cn("h-5 w-5 shrink-0 text-[#495057] transition-transform", open && "rotate-180")} />
      </button>
      {open ? (
        <div id={id} role="listbox" aria-label={label} className="mt-2 overflow-hidden rounded-[12px] border border-[#DEE2E6] bg-[#FFFFFF]">
          {children}
        </div>
      ) : null}
    </div>
  );
}

function DropdownOption({ selected, disabled = false, onClick, label, aside }: { selected: boolean; disabled?: boolean; onClick: () => void; label: string; aside?: string | null }) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      aria-disabled={disabled || undefined}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex min-h-12 w-full items-center justify-between gap-3 border-b border-[#DEE2E6] px-4 text-left text-[15px] leading-5 last:border-b-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#2E7A2E]",
        disabled
          ? "cursor-not-allowed bg-[#F8F9FA] font-semibold text-[#868E96]"
          : selected
            ? "bg-[#F0F9F0] font-bold text-[#2E7A2E]"
            : "bg-[#FFFFFF] font-semibold text-[#212529]",
      )}
    >
      <span className="min-w-0 flex-1 break-keep">{label}</span>
      {aside ? <span className={cn("shrink-0 text-[12px] font-semibold leading-4", disabled ? "text-[#868E96]" : selected ? "text-[#2E7A2E]" : "text-[#495057]")}>{aside}</span> : null}
    </button>
  );
}

/**
 * 조건 변경(기간·품목·도매시장·수량)을 한 시트에서 고른다. 모든 선택은 draft이고 "적용"에서만 확정,
 * ×·배경·뒤로가기는 취소. 목록·지원 여부·검증은 기존 데이터/함수를 그대로 받아 표시만 한다.
 * 크기·색(hex)은 사용자 지정(2026-12-04)이라 공통 버튼 규격·테마 토큰 대신 직접 지정한다.
 */
export function PredictionConditionsSheet({
  open,
  onOpenChange,
  crops,
  value,
  quantityKg,
  quantityLabel,
  marketsFor,
  statusFor,
  onApply,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  crops: CropRow[];
  value: ConditionsDraft;
  quantityKg: number | null;
  /** "출하량" | "매입량" */
  quantityLabel: string;
  marketsFor: (cropId: string | null) => MarketOption[];
  statusFor: (option: MarketOption, horizon: Horizon) => MarketPredictionStatus;
  onApply: (next: ConditionsDraft & { quantityKg: number }) => void;
}) {
  const uid = useId();
  const [draft, setDraft] = useSheetDraft(open, value);
  const [text, setText] = useSheetDraft(open, quantityKg != null ? String(quantityKg) : "");
  const [expanded, setExpanded] = useSheetDraft<"horizon" | "market" | null>(open, null);
  const [adjusted, setAdjusted] = useSheetDraft(open, false);
  const [touched, setTouched] = useState(false);

  const markets = marketsFor(draft.cropId);
  const market = markets.find((o) => o.market.market_id === draft.marketId) ?? null;
  const marketOk = !!market?.supported;
  const check = validateQuantityKg(text);
  const showError = !check.ok && (touched || text !== "");
  const canApply = !!draft.cropId && marketOk && check.ok;

  const pickCrop = (cropId: string) => {
    setExpanded(null);
    if (cropId === draft.cropId) return;
    // 기존 품목 변경 규칙과 동일: 현재 시장이 지원 조합이면 유지, 아니면 첫 지원 시장으로
    const opts = marketsFor(cropId);
    const keep = opts.find((o) => o.market.market_id === draft.marketId)?.supported;
    const first = opts.find((o) => o.supported)?.market.market_id ?? null;
    setAdjusted(!keep && !!first && !!draft.marketId);
    setDraft({ ...draft, cropId, marketId: keep ? draft.marketId : (first ?? draft.marketId) });
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="조건 변경"
      footer={
        <button
          type="button"
          disabled={!canApply}
          onClick={() => check.ok && canApply && onApply({ ...draft, quantityKg: check.value })}
          className="flex h-12 w-full items-center justify-center rounded-[12px] bg-[#2E7A2E] text-[16px] font-bold leading-6 text-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E7A2E] disabled:cursor-not-allowed disabled:bg-[#ADB5BD]"
        >
          적용
        </button>
      }
    >
      <div className="px-5 pb-5 pt-2">
        <span className={LABEL}>예측 기간</span>
        <DropdownField
          id={`${uid}-horizon`}
          label="예측 기간"
          value={`${draft.horizon}일`}
          open={expanded === "horizon"}
          onToggle={() => setExpanded(expanded === "horizon" ? null : "horizon")}
        >
          {HORIZONS.map((d) => (
            <DropdownOption
              key={d}
              selected={draft.horizon === d}
              label={`${d}일`}
              onClick={() => {
                setDraft({ ...draft, horizon: d });
                setExpanded(null);
              }}
            />
          ))}
        </DropdownField>

        <span className={cn(LABEL, "mt-4")}>품목</span>
        <div className="mt-2 flex flex-wrap gap-2">
          {crops.map((c) => {
            const on = c.crop_id === draft.cropId;
            return (
              <button
                key={c.crop_id}
                type="button"
                aria-pressed={on}
                onClick={() => pickCrop(c.crop_id)}
                className={cn(
                  "h-11 rounded-full border px-4 text-[15px] font-bold leading-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E7A2E]",
                  on ? "border-[#2E7A2E] bg-[#2E7A2E] text-[#FFFFFF]" : "border-[#CED4DA] bg-[#FFFFFF] text-[#212529]",
                )}
              >
                {c.crop_name}
              </button>
            );
          })}
        </div>

        <span className={cn(LABEL, "mt-4")}>도매시장</span>
        <DropdownField
          id={`${uid}-market`}
          label="도매시장"
          value={market?.market.market_name ?? "선택해주세요"}
          open={expanded === "market"}
          onToggle={() => setExpanded(expanded === "market" ? null : "market")}
        >
          {markets.length === 0 ? (
            <p className="px-4 py-3 text-[14px] leading-5 text-[#495057]">{draft.cropId ? "등록 시장이 없어요." : "품목을 먼저 선택해주세요."}</p>
          ) : (
            markets.map((o) => {
              const status = statusFor(o, draft.horizon);
              const selected = o.supported && o.market.market_id === draft.marketId;
              return (
                <DropdownOption
                  key={o.market.market_id}
                  selected={selected}
                  disabled={!o.supported}
                  label={o.market.market_name}
                  aside={status === "unsupported" ? "예측 미지원" : selected ? "선택됨" : status === "preparing" ? "예측 준비 중" : null}
                  onClick={() => {
                    setDraft({ ...draft, marketId: o.market.market_id });
                    setAdjusted(false);
                    setExpanded(null);
                  }}
                />
              );
            })
          )}
        </DropdownField>
        {adjusted ? (
          <p role="status" className="mt-2 rounded-[10px] bg-[#FFF4E6] px-3 py-2 text-[13px] font-semibold leading-5 text-[#8A4B00]">
            선택 품목에 맞는 시장으로 변경했어요
          </p>
        ) : null}

        <label htmlFor={`${uid}-qty`} className={cn(LABEL, "mt-4")}>
          {quantityLabel} (kg)
        </label>
        <div
          className={cn(
            "mt-2 flex h-12 items-center gap-2 rounded-[12px] border bg-[#FFFFFF] px-4 focus-within:outline-2 focus-within:outline-[#2E7A2E]",
            showError ? "border-[#C92A2A]" : "border-[#CED4DA]",
          )}
        >
          <input
            id={`${uid}-qty`}
            type="text"
            inputMode="decimal"
            value={text}
            placeholder="직접 입력"
            aria-invalid={showError}
            aria-describedby={`${uid}-qty-err`}
            onFocus={() => setExpanded(null)}
            onBlur={() => setTouched(true)}
            onChange={(e) => setText(e.target.value.replace(/[^\d.\-,]/g, "").slice(0, 12))}
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] font-bold leading-6 tabular-nums text-[#212529] outline-none placeholder:font-semibold placeholder:text-[#ADB5BD]"
          />
          <span className="shrink-0 text-[14px] font-bold leading-5 text-[#495057]">kg</span>
        </div>
        <p id={`${uid}-qty-err`} role={showError ? "alert" : undefined} className="mt-1.5 min-h-5 text-[13px] font-semibold leading-5 text-[#C92A2A]">
          {showError && !check.ok ? check.error : ""}
        </p>
        <div className="mt-1 flex flex-wrap gap-2">
          {PRESETS.map((p) => {
            const on = check.ok && check.value === p;
            return (
              <button
                key={p}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setText(String(p));
                  setExpanded(null);
                }}
                className={cn(
                  "h-10 rounded-full border px-4 text-[13px] font-bold leading-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E7A2E]",
                  on ? "border-[#2E7A2E] bg-[#F0F9F0] text-[#2E7A2E]" : "border-[#CED4DA] bg-[#FFFFFF] text-[#212529]",
                )}
              >
                {formatKgPrice(p)}kg
              </button>
            );
          })}
        </div>
      </div>
    </BottomSheet>
  );
}
