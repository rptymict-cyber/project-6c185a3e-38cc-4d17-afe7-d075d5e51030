import { BottomSheet, SheetOptionRow } from "@/components/common/BottomSheet";
import type { MarketSortKey } from "@/store/market";
import { SORT_LABEL } from "@/store/market";

/** 정렬 — 행을 누르면 즉시 반영하고 닫는다 (기존 동작 유지, 외형만 공통 시트) */
export function SortSheet({
  open,
  onOpenChange,
  value,
  onChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  value: MarketSortKey;
  onChange: (v: MarketSortKey) => void;
}) {
  const opts: MarketSortKey[] = ["volume", "change", "name"];
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="정렬">
      <div className="mt-1 divide-y divide-[#F1F3F5]" role="listbox" aria-label="정렬">
        {opts.map((k) => (
          <SheetOptionRow
            key={k}
            selected={k === value}
            title={SORT_LABEL[k]}
            onClick={() => {
              onChange(k);
              onOpenChange(false);
            }}
          />
        ))}
      </div>
    </BottomSheet>
  );
}
