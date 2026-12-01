import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { SheetOptionRow } from "@/components/common/BottomSheet";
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
          적용
        </SheetPrimaryButton>
      }
    >
      <div className="px-5 pb-2 pt-2">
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
            <button type="button" onClick={() => setQ("")} aria-label="지우기" className="-mr-2 grid h-11 w-11 place-items-center rounded-full text-[#868E96]">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </label>
      </div>
      <div className="pb-2 pt-1">
        {filtered.length === 0 ? (
          <div className="px-5 py-10 text-center text-body text-[#6C757D]">검색 결과가 없어요.</div>
        ) : (
          <div className="divide-y divide-[#F1F3F5]" role="listbox" aria-label="품목">
            {filtered.map((c) => (
              <SheetOptionRow
                key={c.crop_id}
                selected={c.crop_id === draft}
                onClick={() => setDraft(c.crop_id)}
                leading={<CropIcon name={c.crop_name} size={24} />}
                title={c.crop_name}
              />
            ))}
          </div>
        )}
      </div>
    </PredictionSheetFrame>
  );
}
