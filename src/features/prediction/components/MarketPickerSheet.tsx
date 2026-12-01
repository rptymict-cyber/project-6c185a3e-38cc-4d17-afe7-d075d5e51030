import { useEffect, useState } from "react";
import { PredictionSheetFrame, SheetPrimaryButton } from "./PredictionSheetFrame";
import { SheetOptionBadge, SheetOptionRow } from "@/components/common/BottomSheet";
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
      {!cropName ? (
        <p className="px-5 py-8 text-center text-body text-[#6C757D]">품목을 먼저 선택해주세요.</p>
      ) : options.length === 0 ? (
        <p className="px-5 py-8 text-center text-body text-[#6C757D]">{cropName}의 등록 시장이 없어요.</p>
      ) : (
        <div className="mt-1 divide-y divide-[#F1F3F5]" role="listbox" aria-label="도매시장">
          {options.map(({ market, supported }) => (
            <SheetOptionRow
              key={market.market_id}
              selected={market.market_id === draft}
              disabled={!supported}
              onClick={() => setDraft(market.market_id)}
              title={market.market_name}
              subtitle={market.region_name ?? "지역 미제공"}
              badge={!supported ? <SheetOptionBadge>예측 미지원</SheetOptionBadge> : null}
            />
          ))}
        </div>
      )}
    </PredictionSheetFrame>
  );
}
