/** 2026-12-02 지시: '예측 준비 중' 시연 fixture는 사과·강서·7일만 "지원 + 예측 없음"으로, 원본·다른 조합은 그대로 */
import { describe, expect, it } from "vitest";
import { createRepository } from "../repository";
import { buildPredictionScreen } from "../screen";
import { PREPARING_PREVIEW_FIXTURE as F, withPreparingFixture } from "../preview/preparingFixture";
import { keepsPreparingPreview, PREPARING_PREVIEW_PATH } from "../../preparingPreview";
import { ID, V3 } from "./fixtures";

const original = createRepository(V3);
const preview = withPreparingFixture(original);
const published = original.getPublishedRelease()?.release_date ?? null;

const screen = (repo: typeof original, marketId: string, horizon: 7 | 14 | 30, cropId: string = F.cropId) =>
  buildPredictionScreen(
    { viewpoint: "farmer", cropId, marketId, horizon, quantityKg: 100, selectedDate: null, compareMarketIds: [], compareDates: null },
    repo,
    "2026-12-01",
  );

describe("'예측 준비 중' 시연 fixture", () => {
  it("원본에는 사과·강서·7일 예측이 있고 지원 조합이다", () => {
    expect(original.getCropMarket(F.cropId, F.marketId)?.crop_market_id).toBe(F.cropMarketId);
    expect(original.getCropMarket(F.cropId, F.marketId)?.is_prediction_supported).toBe(true);
    expect(original.getPrediction(F.cropMarketId, 7, published)).not.toBeNull();
    expect(screen(original, F.marketId, 7).comboState).toBe("ready");
  });

  it("시연에서는 강서 행이 '예측 준비 중'(선택 가능)이고 결과 화면도 예측·추천·범위 없음", () => {
    const s = screen(preview, F.marketId, 7);
    expect(s.marketStatuses[F.marketId]).toBe("preparing");
    expect(s.comboState).toBe("preparing");
    expect(s.prediction).toBeNull();
    expect(s.recommendation).toBeNull();
    expect(s.axis).toEqual([]);
  });

  it("다른 시장·기간은 원본과 같은 예측을 쓴다", () => {
    expect(screen(preview, F.marketId, 14).prediction?.prediction_id).toBe(screen(original, F.marketId, 14).prediction?.prediction_id);
    expect(screen(preview, ID.garak, 7).prediction?.prediction_id).toBe(screen(original, ID.garak, 7).prediction?.prediction_id);
    const st = screen(preview, ID.garak, 7).marketStatuses;
    expect(Object.entries(st).filter(([k]) => k !== F.marketId).every(([, v]) => v === "ready")).toBe(true);
  });

  it("'예측 미지원'(지원 false)은 시연에서도 그대로 미지원", () => {
    const s = screen(preview, ID.garak, 7, ID.garlic);
    expect(s.marketStatuses[ID.daegu]).toBe("unsupported");
    expect(s.marketStatuses[ID.busan]).toBe("unsupported");
  });

  it("시연 상태는 시연 경로와 그 위에서 연 예측 시트에서만 유지", () => {
    expect(keepsPreparingPreview(PREPARING_PREVIEW_PATH, false)).toBe(true);
    expect(keepsPreparingPreview("/prediction/sheet/market", true)).toBe(true);
    expect(keepsPreparingPreview("/prediction/sheet/market", false)).toBe(false);
    expect(keepsPreparingPreview("/prediction", true)).toBe(false);
    expect(keepsPreparingPreview("/", true)).toBe(false);
  });
});
