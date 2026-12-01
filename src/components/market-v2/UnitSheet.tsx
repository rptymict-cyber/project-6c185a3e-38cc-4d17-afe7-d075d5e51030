import { BottomSheet, SheetOptionRow } from "@/components/common/BottomSheet";
import { UNITS } from "@/lib/mock/market-taxonomy";
import { useMarketFilter } from "@/store/market";

/** 단위 선택 — 행을 누르면 즉시 반영하고 닫는다 (기존 동작 유지, 외형만 공통 시트) */
export function UnitSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { unit, setUnit } = useMarketFilter();
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="단위 선택">
      <div className="mt-1 divide-y divide-[#F1F3F5]" role="listbox" aria-label="단위">
        {UNITS.map((u) => (
          <SheetOptionRow
            key={u}
            selected={u === unit}
            title={u}
            onClick={() => {
              setUnit(u);
              onOpenChange(false);
            }}
          />
        ))}
      </div>
    </BottomSheet>
  );
}
