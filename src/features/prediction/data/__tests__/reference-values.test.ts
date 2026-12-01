/**
 * 2026-12-01 지시의 기준 검증값 (원본 tilda-v3.json + 앱 계산 규칙).
 * kg가격 = raw/trade_unit_kg, 총액 = Math.round(raw×kg/trade_unit_kg), 반올림된 화면가로 재계산하지 않는다.
 */
import { describe, expect, it } from "vitest";
import { createRepository } from "../repository";
import { buildPredictionScreen } from "../screen";
import { homeWeightedAverage, pricePerKg, totalAmount, validUnitKg } from "../calc";
import { ID, V3 } from "./fixtures";

const repo = createRepository(V3);
const one = (n: number | null | undefined) => (n == null ? null : Math.round(n * 10) / 10);
const base = {
  viewpoint: "farmer" as const,
  cropId: ID.apple,
  marketId: ID.garak,
  horizon: 7 as const,
  quantityKg: 100,
  selectedDate: null,
  compareMarketIds: [] as string[],
  compareDates: null,
};
const TODAY = "2026-12-01";

describe("원본 데이터 보존", () => {
  it("11개 테이블 9,290행", () => {
    const tables = Object.values(V3).filter(Array.isArray) as unknown[][];
    expect(tables).toHaveLength(11);
    expect(tables.reduce((n, t) => n + t.length, 0)).toBe(9290);
  });
});

describe("가락 사과 예측 기준값", () => {
  it("7일: 실제 11/14 2963.3원/kg, 농민 11/18 2992.7원/kg·299,270원, 요약 2992.7/2964.7/2893.6", () => {
    const s = buildPredictionScreen(base, repo, TODAY);
    expect(s.prediction?.prediction_base_date).toBe("2026-11-15");
    expect(s.reflected?.trade_date).toBe("2026-11-14");
    expect(one(pricePerKg(s.reflected?.actual_avg_price, s.unitKg))).toBe(2963.3);
    expect(s.recState.kind).toBe("ok");
    if (s.recState.kind !== "ok") return;
    expect(s.recState.date).toBe("2026-11-18");
    expect(s.recState.past).toBe(true);
    expect(one(pricePerKg(s.recState.median, s.unitKg))).toBe(2992.7);
    expect(totalAmount(s.recState.median, 100, s.unitKg)).toBe(299270);
    expect([s.summary?.max.value, s.summary?.avg, s.summary?.min.value].map((v) => one(pricePerKg(v, s.unitKg)))).toEqual([2992.7, 2964.7, 2893.6]);
  });
  it("7일 11/18 price_50 하한 2810.5 · 상한 3186.7원/kg", () => {
    const s = buildPredictionScreen({ ...base, selectedDate: "2026-11-18" }, repo, TODAY);
    expect(s.selectedDay.kind).toBe("forecast");
    if (s.selectedDay.kind !== "forecast") return;
    expect(s.selectedDay.p50?.map((v) => one(pricePerKg(v, s.unitKg)))).toEqual([2810.5, 3186.7]);
  });
  it("7일 유통인 11/21 2893.6원/kg·289,360원", () => {
    const s = buildPredictionScreen({ ...base, viewpoint: "wholesaler" }, repo, TODAY);
    expect(s.recState.kind === "ok" && [s.recState.date, one(pricePerKg(s.recState.median, s.unitKg)), totalAmount(s.recState.median, 100, s.unitKg)]).toEqual([
      "2026-11-21",
      2893.6,
      289360,
    ]);
  });
  it("14일 농민 11/16 2972.6·297,260원, 30일 농민 11/16 2995·299,500원", () => {
    for (const [horizon, kg, total] of [
      [14, 2972.6, 297260],
      [30, 2995, 299500],
    ] as const) {
      const s = buildPredictionScreen({ ...base, horizon }, repo, TODAY);
      expect(s.recState.kind === "ok" && [s.recState.date, one(pricePerKg(s.recState.median, s.unitKg)), totalAmount(s.recState.median, 100, s.unitKg)]).toEqual([
        "2026-11-16",
        kg,
        total,
      ]);
    }
  });
});

describe("30일 비교 (가락·강서, 12/1·12/8, 100kg)", () => {
  it("조합별 금액과 비교 금액 차이 60,160원 (유효 max−min)", () => {
    const gangseo = repo.listMarketsForCrop(ID.apple).find((o) => o.market.market_name === "서울 강서시장")!.market.market_id;
    const s = buildPredictionScreen({ ...base, compareMarketIds: [ID.garak, gangseo], compareDates: ["2026-12-01", "2026-12-08"] }, repo, TODAY);
    const total = (d: string, m: string) => s.compare?.ranked.cells.find((c) => c.date === d && c.marketId === m)?.total;
    expect(total("2026-12-01", ID.garak)).toBe(278020);
    expect(total("2026-12-01", gangseo)).toBe(217860);
    expect(total("2026-12-08", ID.garak)).toBe(264150);
    expect(total("2026-12-08", gangseo)).toBe(224220);
    expect(s.compare?.ranked.diff).toBe(60160);
    // 농민: 판매금액 내림차순 → 1위는 12/1 가락
    expect(s.compare?.ranked.cells[0]).toMatchObject({ date: "2026-12-01", marketId: ID.garak, rank: 1, best: true });
  });
});

describe("홈 평균 시세 (원본 가격/거래량 가중평균)", () => {
  it("사과 2753.7원/kg·−8.7%, 배추 625.1원/kg·+10.2% (11/14 거래 기준)", () => {
    const published = repo.getPublishedRelease()?.release_date ?? null;
    const avg = (name: string) => {
      const crop = repo.listCrops().find((c) => c.crop_name === name)!;
      const markets = repo.listMarketsForCrop(crop.crop_id).map((o) => ({
        marketId: o.market.market_id,
        rows: repo.getActualPrices(o.cropMarket.crop_market_id, published),
      }));
      return homeWeightedAverage(validUnitKg(crop), markets);
    };
    const apple = avg("사과");
    const cabbage = avg("배추");
    expect(apple.status === "ok" && [apple.date, one(apple.avgKg), one(apple.pct)]).toEqual(["2026-11-14", 2753.7, -8.7]);
    expect(cabbage.status === "ok" && [cabbage.date, one(cabbage.avgKg), one(cabbage.pct)]).toEqual(["2026-11-14", 625.1, 10.2]);
  });
});
