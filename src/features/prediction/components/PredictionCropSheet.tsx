import { useEffect, useMemo, useState } from "react";
import { Check, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { CropIcon } from "@/components/crop-icon";
import { PredictionSheetFrame, SheetPrimaryButton } from "./PredictionSheetFrame";
import type { CropRow } from "../data/contract";

/** 예측 품목 선택 (목록·순서는 crop 데이터). 분류·품종은 표시하지 않는다 */
export function PredictionCropSheet({
  open,
  onOpenChange,
  crops,
  selectedCropId,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  crops: CropRow[];
  selectedCropId: string | null;
  onSelect: (cropId: string) => void;
}) {
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState<string | null>(selectedCropId);
  useEffect(() => {
    if (open) {
      setDraft(selectedCropId);
      setQ("");
    }
  }, [open, selectedCropId]);
  const filtered = useMemo(() => {
    const query = q.trim();
    return query ? crops.filter((c) => c.crop_name.includes(query)) : crops;
  }, [q, crops]);

  return (
    <PredictionSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title="품목 선택"
      footer={
        <SheetPrimaryButton disabled={!draft} onClick={() => draft && onSelect(draft)}>
          적용하기
        </SheetPrimaryButton>
      }
    >
      <div className="px-4 pb-2 pt-3">
        <label className="flex h-11 items-center gap-2 rounded-full border border-[#E9ECEF] bg-white px-4">
          <Search className="h-4 w-4 text-[#868E96]" aria-hidden />
          <span className="sr-only">예측 품목 검색</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="예측 품목 검색"
            className="h-full flex-1 bg-transparent text-body text-foreground outline-none placeholder:text-[#ADB5BD]"
          />
          {q && (
            <button type="button" onClick={() => setQ("")} aria-label="지우기" className="grid h-5 w-5 place-items-center rounded-full text-[#868E96]">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </label>
      </div>
      <div className="px-4 pb-4 pt-2">
        {filtered.length === 0 ? (
          <div className="py-10 text-center text-body text-[#868E96]">검색 결과가 없어요.</div>
        ) : (
          <ul className="divide-y divide-[#F1F3F5] overflow-hidden rounded-xl border border-[#E9ECEF] bg-white" role="listbox" aria-label="품목">
            {filtered.map((c) => {
              const active = c.crop_id === draft;
              return (
                <li key={c.crop_id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => setDraft(c.crop_id)}
                    className={cn("flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left active:bg-[#F8F9FA]", active && "bg-[#F0F9F0]")}
                  >
                    <CropIcon name={c.crop_name} size={24} />
                    <span className={cn("min-w-0 flex-1 text-body font-semibold", active ? "text-[#1F5C1F]" : "text-foreground")}>{c.crop_name}</span>
                    {active && <Check className="h-5 w-5 text-[#3A8A3A]" aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </PredictionSheetFrame>
  );
}
