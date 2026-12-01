import { useEffect, useState } from "react";
import { BottomSheet, SheetApplyButton, SheetOptionRow } from "@/components/common/BottomSheet";
import { MARKET_OPTIONS } from "@/lib/mock/statistics-mock";
import { AlertTriangle } from "lucide-react";


export function StatsMarketSheet({
  open, onOpenChange, selected, onConfirm,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  selected: string[];
  onConfirm: (m: string[]) => void;
}) {
  const [draft, setDraft] = useState<string[]>(selected);
  const [warn, setWarn] = useState(false);

  useEffect(() => { if (open) { setDraft(selected); setWarn(false); } }, [open, selected]);

  const toggle = (id: string) => {
    setWarn(false);
    if (id === "전국") { setDraft(["전국"]); return; }
    const has = draft.includes(id);
    let next = has ? draft.filter((m) => m !== id) : [...draft.filter((m) => m !== "전국"), id];
    if (!has && selected.includes("전국")) setWarn(true);
    if (next.length === 0) next = ["전국"];
    setDraft(next);
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="시장 선택"
      footer={
        <SheetApplyButton
          onClick={() => {
            onConfirm(draft);
            onOpenChange(false);
          }}
        />
      }
    >
      {warn && (
        <div role="alert" className="mx-5 mb-2 mt-1 flex items-center gap-2 rounded-[10px] bg-[#FFF4E6] px-3 py-2 text-[14px] leading-5 text-[#9A4A00]">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
          <span>전국과 개별 시장은 함께 선택할 수 없어요</span>
        </div>
      )}
      <div className="mt-1 divide-y divide-[#F1F3F5]" role="group" aria-label="시장">
        {MARKET_OPTIONS.map((m) => (
          <SheetOptionRow key={m.id} multi selected={draft.includes(m.id)} title={m.label} onClick={() => toggle(m.id)} />
        ))}
      </div>
    </BottomSheet>
  );
}
