/** 2026-12-01 지시: 도매시장 선택 목록의 예측 미지원/예측 준비 중 판정 (crop_market.is_prediction_supported 기준) */
import { describe, expect, it } from "vitest";
import { createRepository } from "../repository";
import { buildPredictionScreen } from "../screen";
import { fixtureDataset, ID, V3 } from "./fixtures";

const screenFor = (cropId: string, repo = createRepository(V3)) =>
  buildPredictionScreen(
    { viewpoint: "farmer", cropId, marketId: ID.garak, horizon: 7, quantityKg: 100, selectedDate: null, compareMarketIds: [], compareDates: null },
    repo,
    "2026-12-01",
  );

describe("도매시장 선택: 품목×시장 지원 여부", () => {
  it("마늘은 대구 북부·부산 엄궁만 예측 미지원, 목록에서 숨기지 않는다", () => {
    const s = screenFor(ID.garlic);
    expect(s.marketOptions).toHaveLength(5);
    const unsupported = Object.entries(s.marketStatuses).filter(([, v]) => v === "unsupported").map(([k]) => k);
    expect(unsupported.sort()).toEqual([ID.busan, ID.daegu].sort());
  });
  it("다른 품목은 같은 시장이라도 실제 조합 값을 쓴다 (사과 대구 북부는 지원)", () => {
    const s = screenFor(ID.apple);
    expect(s.marketStatuses[ID.daegu]).toBe("ready");
    expect(s.marketStatuses[ID.busan]).toBe("ready");
  });
  it("지원인데 예측이 없으면 미지원이 아니라 예측 준비 중", () => {
    const ds = fixtureDataset();
    const cm = ds.crop_market.find((c) => c.crop_id === ID.apple && c.market_id === ID.daegu)!;
    ds.prediction = ds.prediction.filter((p) => p.crop_market_id !== cm.crop_market_id);
    const s = screenFor(ID.apple, createRepository(ds));
    expect(s.marketStatuses[ID.daegu]).toBe("preparing");
    expect(s.marketOptions.find((o) => o.market.market_id === ID.daegu)?.supported).toBe(true);
  });
});
