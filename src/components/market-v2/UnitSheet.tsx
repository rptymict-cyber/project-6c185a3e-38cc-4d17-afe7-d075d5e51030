import { BottomSheet, SheetApplyButton, SheetOptionRow, useSheetDraft } from "@/components/common/BottomSheet";
import { UNITS } from "@/lib/mock/market-taxonomy";
import { useMarketFilter } from "@/store/market";

/** 단위 선택 — 행은 임시 선택만, "적용"에서 저장·닫기 (닫기 = 취소) */
export function UnitSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { unit, setUnit } = useMarketFilter();
  const [draft, setDraft] = useSheetDraft(open, unit);
  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="단위 선택"
      footer={
        <SheetApplyButton
          onClick={() => {
            setUnit(draft);
            onOpenChange(false);
          }}
        />
      }
    >
      <div className="mt-1 divide-y divide-[#F1F3F5]" role="listbox" aria-label="단위">
        {UNITS.map((u) => (
          <SheetOptionRow
            key={u}
            selected={u === draft}
            title={u}
            onClick={() => setDraft(u)}
          />
        ))}
      </div>
    </BottomSheet>
  );
}
