import { useEffect, useState } from "react";
import { PredictionSheetFrame, SheetPrimaryButton } from "./PredictionSheetFrame";
import { SheetOptionBadge, SheetOptionRow } from "@/components/common/BottomSheet";
import type { MarketOption } from "../data/repository";
import type { MarketPredictionStatus } from "../data/marketStatus";

/**
 * 선택 품목의 crop_market 시장 (market.display_order). 미지원 시장도 숨기지 않고 "예측 미지원" 칩과 함께 선택 불가로 표시.
 * 지원이지만 해당 기간 예측이 없으면 "예측 준비 중" 칩(선택 가능). 사용자가 2026-12-01 유지 결정. 행 선택은 draft만, "적용"에서 저장·닫기, 닫기/취소는 원래 값 유지
 */
export function MarketPickerSheet({
  open,
  onOpenChange,
  options,
  statuses = {},
  cropName,
  value,
  onChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  options: MarketOption[];
  statuses?: Record<string, MarketPredictionStatus>;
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
      {!cropName ? (
        <p className="px-5 py-8 text-center text-body text-[#6C757D]">품목을 먼저 선택해주세요.</p>
      ) : options.length === 0 ? (
        <p className="px-5 py-8 text-center text-body text-[#6C757D]">{cropName}의 등록 시장이 없어요.</p>
      ) : (
        <div className="mt-1" role="listbox" aria-label="도매시장">
          {options.map(({ market, supported }, i) => {
            const status = statuses[market.market_id] ?? (supported ? "ready" : "unsupported");
            return (
              <SheetOptionRow
                key={market.market_id}
                selected={supported && market.market_id === draft}
                disabled={!supported}
                accent
                divider={i < options.length - 1}
                onClick={() => supported && setDraft(market.market_id)}
                title={market.market_name}
                subtitle={market.region_name ?? "지역 미제공"}
                badge={
                  status === "unsupported" ? (
                    <SheetOptionBadge>예측 미지원</SheetOptionBadge>
                  ) : status === "preparing" ? (
                    <SheetOptionBadge>예측 준비 중</SheetOptionBadge>
                  ) : null
                }
              />
            );
          })}
        </div>
      )}
    </PredictionSheetFrame>
  );
}
