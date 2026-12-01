import { useEffect, useState } from "react";
import { SheetSearch } from "./MarketSheet";
import { BottomSheet, SheetOptionRow } from "@/components/common/BottomSheet";
import { getCorporations } from "@/lib/mock/corporations";
import { useMarketFilter } from "@/store/market";

/** 법인 선택 — 행을 누르면 즉시 반영하고 닫는다 (기존 동작 유지, 외형만 공통 시트) */
export function CorporationSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { marketId, marketLabel, corpId, setCorp } = useMarketFilter();
  const corps = getCorporations(marketId);
  const [q, setQ] = useState("");
  useEffect(() => {
    if (open) setQ("");
  }, [open]);
  const query = q.trim().toLowerCase();
  const filtered = query ? corps.filter((c) => c.label.toLowerCase().includes(query)) : corps;

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="법인 선택" description={`${marketLabel} 소속`}>
      <div className="pt-2">
        <SheetSearch value={q} onChange={setQ} placeholder="도매법인명 검색" />
      </div>
      {filtered.length === 0 ? <p className="px-5 py-6 text-center text-caption text-[#6C757D]">검색 결과가 없어요.</p> : null}
      <div className="divide-y divide-[#F1F3F5]" role="listbox" aria-label="도매법인">
        {filtered.map((c) => (
          <SheetOptionRow
            key={c.id}
            selected={c.id === corpId}
            title={c.label}
            onClick={() => {
              setCorp(c.id, c.label);
              onOpenChange(false);
            }}
          />
        ))}
      </div>
    </BottomSheet>
  );
}
