import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Horizon, UiViewpoint } from "./data/contract";
import { onTildaReady, repository } from "./data/source";
import {
  DEFAULT_VIEW_STATE,
  migrateViewState,
  VIEW_STATE_VERSION,
  type PredictionViewPersisted,
} from "./data/migrate";

interface PredictionViewState extends PredictionViewPersisted {
  /** 차트/선택일 영역에서 고른 날짜 (저장하지 않음) */
  selectedDate: string | null;
  setViewpoint: (v: UiViewpoint) => void;
  setHorizon: (h: Horizon) => void;
  setQuantityKg: (kg: number) => void;
  setCropId: (id: string | null) => void;
  setMarketId: (id: string | null) => void;
  setSelectedDate: (d: string | null) => void;
  setCompareMarketIds: (ids: string[]) => void;
  setCompareDates: (d: string[] | null) => void;
  clearIdNotice: () => void;
}

export const usePredictionView = create<PredictionViewState>()(
  persist(
    (set) => ({
      ...DEFAULT_VIEW_STATE,
      selectedDate: null,
      setViewpoint: (viewpoint) => set({ viewpoint }),
      setHorizon: (horizon) => set({ horizon, selectedDate: null }),
      setQuantityKg: (quantityKg) => set({ quantityKg, quantityNotice: null }),
      setCropId: (cropId) => set({ cropId, selectedDate: null, compareDates: null }),
      setMarketId: (marketId) => set({ marketId, selectedDate: null, compareDates: null }),
      setSelectedDate: (selectedDate) => set({ selectedDate }),
      setCompareMarketIds: (compareMarketIds) => set({ compareMarketIds, compareDates: null }),
      setCompareDates: (compareDates) => set({ compareDates }),
      clearIdNotice: () => set({ idNotice: null }),
    }),
    {
      name: "agdict:aiPricePrediction",
      version: VIEW_STATE_VERSION,
      migrate: (persisted, fromVersion) => migrateViewState(persisted, fromVersion),
      partialize: (s) => ({
        viewpoint: s.viewpoint,
        cropId: s.cropId,
        marketId: s.marketId,
        quantityKg: s.quantityKg,
        horizon: s.horizon,
        quantityNotice: s.quantityNotice,
        idNotice: s.idNotice,
        compareMarketIds: s.compareMarketIds,
        compareDates: s.compareDates,
      }),
    },
  ),
);

/** 데이터 준비 후: 처음 방문(선택 없음, 이관 안내 없음)이면 첫 품목·첫 지원 시장을 기본값으로 */
onTildaReady(() => {
  const st = usePredictionView.getState();
  if (st.cropId || st.idNotice) return;
  const crop = repository.listCrops()[0]?.crop_id ?? null;
  const market = repository.listMarketsForCrop(crop).find((o) => o.supported)?.market.market_id ?? null;
  usePredictionView.setState({ cropId: crop, marketId: st.marketId ?? market });
});
