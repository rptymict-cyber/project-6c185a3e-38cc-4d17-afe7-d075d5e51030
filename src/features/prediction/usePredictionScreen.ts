import { useMemo, useRef } from "react";
import { useNavigate, useRouter, useSearch } from "@tanstack/react-router";
import { toast } from "sonner";
import { usePredictionView } from "./usePredictionView";
import { repository, useTildaData } from "./data/source";
import { buildPredictionScreen } from "./data/screen";
import { predictionToday } from "./data/clock";
import { safeInternalReturn } from "./data/calc";

export function usePredictionScreen() {
  const s = usePredictionView();
  const { status, version } = useTildaData();
  const today = predictionToday();
  const screen = useMemo(
    () =>
      buildPredictionScreen(
        {
          viewpoint: s.viewpoint,
          cropId: s.cropId,
          marketId: s.marketId,
          horizon: s.horizon,
          quantityKg: s.quantityKg,
          selectedDate: s.selectedDate,
          compareMarketIds: s.compareMarketIds,
          compareDates: s.compareDates,
        },
        repository,
        today,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version, s.viewpoint, s.cropId, s.marketId, s.horizon, s.quantityKg, s.selectedDate, s.compareMarketIds, s.compareDates, today],
  );
  // 차트 축·전환점은 예측 묶음(데이터 버전·예측·시장)에만 의존한다.
  // 날짜 선택·관점·수량·비교 조건이 바뀌어도 같은 배열을 넘겨 차트 상태가 유지되게 한다.
  const chartKey = `${version}|${screen.prediction?.prediction_id ?? ""}|${screen.market?.market_id ?? ""}`;
  const chartCache = useRef<{ key: string; axis: typeof screen.axis; turning: typeof screen.turning } | null>(null);
  if (!chartCache.current || chartCache.current.key !== chartKey) {
    chartCache.current = { key: chartKey, axis: screen.axis, turning: screen.turning };
  }
  return Object.assign(screen, {
    axis: chartCache.current.axis,
    turning: chartCache.current.turning,
    dataStatus: status,
  });
}

export const MARKET_ADJUSTED_TOAST = "선택 품목에 맞는 시장으로 변경했어요";

/** 품목 변경: 선택 시장이 지원 조합이면 유지, 아니면 첫 지원 시장으로 변경 후 안내 */
export function applyCropSelection(cropId: string) {
  const st = usePredictionView.getState();
  const opts = repository.listMarketsForCrop(cropId);
  const cur = opts.find((o) => o.market.market_id === st.marketId);
  st.setCropId(cropId);
  st.setCompareMarketIds(st.compareMarketIds.filter((id) => opts.some((o) => o.supported && o.market.market_id === id)));
  if (cur?.supported) return;
  const first = opts.find((o) => o.supported);
  if (first) {
    st.setMarketId(first.market.market_id);
    if (st.marketId) toast(MARKET_ADJUSTED_TOAST);
  }
}

/* ── 시트 Route 열기/닫기 ── */
let openedFromParent = false;

export type PredictionSheetPath =
  | "/prediction/sheet/conditions"
  | "/prediction/sheet/crop"
  | "/prediction/sheet/quantity"
  | "/prediction/sheet/market"
  | "/prediction/sheet/range"
  | "/prediction/sheet/compare-markets"
  | "/prediction/sheet/compare-dates"
  | "/prediction/sheet/recommendation";

export function useOpenSheet() {
  const navigate = useNavigate();
  return (to: PredictionSheetPath, search?: Record<string, string>) => {
    openedFromParent = true;
    navigate({ to, search: (search ?? {}) as never });
  };
}

/** 닫기: 부모에서 열었으면 뒤로, 직접 진입이면 안전한 내부 return 또는 부모로 */
export function useCloseSheet() {
  const router = useRouter();
  const search = useSearch({ strict: false }) as { return?: string };
  return () => {
    const ret = safeInternalReturn(search.return);
    if (openedFromParent && !ret) {
      openedFromParent = false;
      router.history.back();
      return;
    }
    openedFromParent = false;
    router.history.replace(ret ?? "/prediction");
  };
}
