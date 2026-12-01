import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { toast } from "sonner";
import { BottomSheet, SheetApplyButton, SheetOptionRow } from "@/components/common/BottomSheet";
import { WEATHER_PROVINCES, WEATHER_REGIONS } from "@/lib/mock/weather";
import { useWeatherRegion } from "@/store/weatherRegion";
import { LOCATION_FAILED_MESSAGE, useLocation } from "@/store/location";
import { SheetSearch } from "@/components/market-v2/MarketSheet";

export function WeatherRegionSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const regionId = useWeatherRegion((s) => s.regionId);
  const setRegionId = useWeatherRegion((s) => s.setRegionId);
  const request = useLocation((s) => s.request);
  const pending = useLocation((s) => s.pending);
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState<string | null>(regionId);
  useEffect(() => {
    if (open) {
      setQ("");
      setDraft(regionId);
    }
  }, [open, regionId]);

  const query = q.trim().toLowerCase();
  const filtered = query
    ? WEATHER_REGIONS.filter(
        (r) => r.fullName.toLowerCase().includes(query) || r.name.toLowerCase().includes(query),
      )
    : WEATHER_PROVINCES;

  const useCurrent = async () => {
    const ok = await request();
    if (!ok) {
      toast(LOCATION_FAILED_MESSAGE);
      return;
    }
    setRegionId(null);
    toast("현재 위치 기준 날씨로 바꿨어요.");
    onOpenChange(false);
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="지역 선택"
      footer={
        <SheetApplyButton
          disabled={!draft}
          onClick={() => {
            if (draft) setRegionId(draft);
            onOpenChange(false);
          }}
        />
      }
    >
      <div className="px-5 pb-2 pt-2">
        <button
          type="button"
          onClick={useCurrent}
          disabled={pending}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-[12px] border-[1.5px] border-[#3A8A3A] bg-[#3A8A3A0D] py-3 text-body font-bold text-[#2E7A2E]"
        >
          <MapPin className="h-4 w-4" />
          현재 위치로 설정
        </button>
      </div>

      <SheetSearch value={q} onChange={setQ} placeholder="시·군·구 검색" />

      {filtered.length === 0 ? <p className="px-5 py-6 text-center text-caption text-[#6C757D]">검색 결과가 없어요.</p> : null}
      <div className="divide-y divide-[#F1F3F5] pt-1" role="listbox" aria-label="지역">
        {filtered.map((r) => (
          <SheetOptionRow key={r.id} selected={r.id === draft} title={r.fullName} onClick={() => setDraft(r.id)} />
        ))}
      </div>
    </BottomSheet>
  );
}
