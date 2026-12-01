import { useEffect, useRef, useState } from "react";
import { PredictionSheetFrame, SheetPrimaryButton } from "./PredictionSheetFrame";
import { SheetOptionBadge, SheetOptionRow } from "@/components/common/BottomSheet";
import type { MarketOption } from "../data/repository";
import { canApplyCompareDraft, COMPARE_MARKETS_MAX, initialCompareDraft, toggleCompareDraft } from "../data/compareDraft";

/** 비교할 도매시장 (지원 시장 1~2곳). 행 선택은 draft만 바꾸고 "적용"에서만 저장·닫기. ×/뒤로/배경 닫기는 draft를 버린다 */
export function CompareMarketsSheet({
  open,
  onOpenChange,
  options,
  saved,
  currentMarketId,
  onChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  options: MarketOption[];
  /** 저장된 비교 시장 배열 (비어 있으면 현재 시장을 draft 기본값으로) */
  saved: string[];
  currentMarketId: string | null;
  onChange: (ids: string[]) => void;
}) {
  const [draft, setDraft] = useState<string[]>(() => initialCompareDraft(saved, currentMarketId, options));
  const [limitHit, setLimitHit] = useState(false);
  // 열릴 때 한 번만 초기화 (다시 그려질 때 임의 재선택하지 않음)
  const latest = useRef({ saved, currentMarketId, options });
  latest.current = { saved, currentMarketId, options };
  useEffect(() => {
    if (!open) return;
    const l = latest.current;
    setDraft(initialCompareDraft(l.saved, l.currentMarketId, l.options));
    setLimitHit(false);
  }, [open]);

  const toggle = (id: string) => {
    const r = toggleCompareDraft(draft, id, options);
    setDraft(r.next);
    setLimitHit(r.limitHit);
  };

  return (
    <PredictionSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title="비교할 도매시장 선택"
      description="시장 1~2곳을 선택해주세요"
      footer={
        <SheetPrimaryButton disabled={!canApplyCompareDraft(draft)} onClick={() => canApplyCompareDraft(draft) && onChange(draft)}>
          적용
        </SheetPrimaryButton>
      }
    >
      {limitHit ? (
        <p role="alert" className="px-5 pt-1 text-[14px] font-semibold leading-5 text-[#C2410C]">
          최대 {COMPARE_MARKETS_MAX}곳까지 선택할 수 있어요
        </p>
      ) : null}
      <div className="mt-2 divide-y divide-[#F1F3F5] border-y border-[#F1F3F5]" role="group" aria-label="비교할 도매시장">
        {options.map(({ market, supported }) => (
          <SheetOptionRow
            key={market.market_id}
            multi
            selected={draft.includes(market.market_id)}
            disabled={!supported}
            onClick={() => toggle(market.market_id)}
            title={market.market_name}
            subtitle={market.region_name ?? "지역 미제공"}
            badge={!supported ? <SheetOptionBadge>예측 미지원</SheetOptionBadge> : null}
          />
        ))}
      </div>
    </PredictionSheetFrame>
  );
}
