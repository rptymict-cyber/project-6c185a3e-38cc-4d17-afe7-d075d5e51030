import { useEffect, useState } from "react";
import { SheetSearch } from "./MarketSheet";
import { BottomSheet, SheetApplyButton, SheetOptionRow, useSheetDraft } from "@/components/common/BottomSheet";
import { getCorporations } from "@/lib/mock/corporations";
import { useMarketFilter } from "@/store/market";

/** 법인 선택 — 행은 임시 선택만, "적용"에서 저장·닫기 (닫기 = 취소) */
export function CorporationSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { marketId, marketLabel, corpId, corpLabel, setCorp } = useMarketFilter();
  const [draft, setDraft] = useSheetDraft(open, { id: corpId, label: corpLabel });
  const corps = getCorporations(marketId);
  const [q, setQ] = useState("");
  useEffect(() => {
    if (open) setQ("");
  }, [open]);
  const query = q.trim().toLowerCase();
  const filtered = query ? corps.filter((c) => c.label.toLowerCase().includes(query)) : corps;

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="법인 선택"
      description={`${marketLabel} 소속`}
      footer={
        <SheetApplyButton
          onClick={() => {
            setCorp(draft.id, draft.label);
            onOpenChange(false);
          }}
        />
      }
    >
      <div className="pt-2">
        <SheetSearch value={q} onChange={setQ} placeholder="도매법인명 검색" />
      </div>
      {filtered.length === 0 ? <p className="px-5 py-6 text-center text-caption text-[#6C757D]">검색 결과가 없어요.</p> : null}
      <div className="divide-y divide-[#F1F3F5]" role="listbox" aria-label="도매법인">
        {filtered.map((c) => (
          <SheetOptionRow
            key={c.id}
            selected={c.id === draft.id}
            title={c.label}
            onClick={() => setDraft({ id: c.id, label: c.label })}
          />
        ))}
      </div>
    </BottomSheet>
  );
}
