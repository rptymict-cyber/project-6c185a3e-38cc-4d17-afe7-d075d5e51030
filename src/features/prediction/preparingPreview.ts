/**
 * '예측 준비 중' 시연 경로(/prediction/preview/preparing) 수명 관리.
 *
 * - 들어오면: 원본 저장소 위에 fixture overlay를 끼우고, 조건을 사과·강서·7일로 맞춘다.
 *   이때 AI 예측 조건 저장(localStorage)을 잠시 끊어 시연 조건이 저장 상태에 남지 않게 한다.
 * - 시연 경로 위에서 연 /prediction/sheet/* 시트에서는 같은 시연 상태를 유지한다.
 * - 그 밖의 경로로 나가면: overlay를 빼고 들어오기 전 조건과 저장을 그대로 되돌린다.
 */
import { useEffect, useLayoutEffect } from "react";
import type { StateStorage } from "zustand/middleware";
import { onTildaReady, setRepositoryOverlay } from "./data/source";
import { PREPARING_PREVIEW_FIXTURE, withPreparingFixture } from "./data/preview/preparingFixture";
import { usePredictionView } from "./usePredictionView";

export const PREPARING_PREVIEW_PATH = "/prediction/preview/preparing";

type ViewState = ReturnType<typeof usePredictionView.getState>;
type Snapshot = Pick<
  ViewState,
  | "viewpoint"
  | "cropId"
  | "marketId"
  | "quantityKg"
  | "horizon"
  | "quantityNotice"
  | "idNotice"
  | "compareMarketIds"
  | "compareDates"
  | "selectedDate"
>;

const NOOP_STORAGE = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
} satisfies StateStorage;

let previewActive = false;
let snapshot: Snapshot | null = null;
let savedStorage: ReturnType<typeof usePredictionView.persist.getOptions>["storage"];

export function isPreparingPreviewActive() {
  return previewActive;
}

function applyFixtureConditions() {
  if (!previewActive) return;
  usePredictionView.setState({
    cropId: PREPARING_PREVIEW_FIXTURE.cropId,
    marketId: PREPARING_PREVIEW_FIXTURE.marketId,
    horizon: PREPARING_PREVIEW_FIXTURE.horizon,
    selectedDate: null,
    compareMarketIds: [],
    compareDates: null,
    idNotice: null,
  });
}

export function enterPreparingPreview() {
  if (previewActive) return;
  previewActive = true;
  const s = usePredictionView.getState();
  snapshot = {
    viewpoint: s.viewpoint,
    cropId: s.cropId,
    marketId: s.marketId,
    quantityKg: s.quantityKg,
    horizon: s.horizon,
    quantityNotice: s.quantityNotice,
    idNotice: s.idNotice,
    compareMarketIds: s.compareMarketIds,
    compareDates: s.compareDates,
    selectedDate: s.selectedDate,
  };
  savedStorage = usePredictionView.persist.getOptions().storage;
  usePredictionView.persist.setOptions({ storage: NOOP_STORAGE as never });
  setRepositoryOverlay(withPreparingFixture);
  applyFixtureConditions();
  onTildaReady(applyFixtureConditions);
}

export function exitPreparingPreview() {
  if (!previewActive) return;
  previewActive = false;
  setRepositoryOverlay(null);
  usePredictionView.persist.setOptions({ storage: savedStorage });
  if (snapshot) usePredictionView.setState(snapshot);
  snapshot = null;
}

/** 시연 경로이거나, 시연 중 그 위에서 연 예측 시트면 유지 */
export function keepsPreparingPreview(pathname: string, active: boolean): boolean {
  if (pathname === PREPARING_PREVIEW_PATH) return true;
  return active && pathname.startsWith("/prediction/sheet/");
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** /prediction 부모 화면에서 호출: 경로에 따라 시연 상태를 켜고 끈다 */
export function usePreparingPreviewLifecycle(pathname: string) {
  useIsoLayoutEffect(() => {
    if (keepsPreparingPreview(pathname, previewActive)) enterPreparingPreview();
    else exitPreparingPreview();
  }, [pathname]);
  useIsoLayoutEffect(() => () => exitPreparingPreview(), []);
}
