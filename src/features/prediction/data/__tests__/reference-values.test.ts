/**
 * 2026-12-01 지시의 기준 검증값 (원본 tilda-v3.json + 앱 계산 규칙).
 * kg가격 = raw/trade_unit_kg, 총액 = Math.round(raw×kg/trade_unit_kg), 반올림된 화면가로 재계산하지 않는다.
 */
import { describe, expect, it } from "vitest";
import { createRepository } from "../repository";
import { buildPredictionScreen } from "../screen";
import { formatPrice, homeWeightedAverage, pricePerKg, totalAmount, validUnitKg } from "../calc";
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
  it("7일 11/18 90% 범위: 원본 price_90 [25673,34886] → 하한 2,567 · 상한 3,489원/kg, 100kg 256,730·348,860원 (중앙 2,993원/kg·299,270원 유지)", () => {
    const s = buildPredictionScreen({ ...base, selectedDate: "2026-11-18" }, repo, TODAY);
    expect(s.selectedDay.kind).toBe("forecast");
    if (s.selectedDay.kind !== "forecast") return;
    expect(s.selectedDay.p90).toEqual([25673, 34886]);
    expect(s.selectedDay.p90?.map((v) => formatPrice(pricePerKg(v, s.unitKg)))).toEqual(["2,567", "3,489"]);
    expect(s.selectedDay.p90?.map((v) => totalAmount(v, 100, s.unitKg))).toEqual([256730, 348860]);
    expect(formatPrice(pricePerKg(s.selectedDay.median, s.unitKg))).toBe("2,993");
    expect(totalAmount(s.selectedDay.median, 100, s.unitKg)).toBe(299270);
    // 원본 50%는 그대로 보존 (화면에서는 쓰지 않음)
    expect(s.prediction?.daily_predictions.find((d) => d.date === "2026-11-18")?.price_50).toEqual([28105, 31867]);
  });
  it("price_90이 없으면 범위 없음(50%로 대체하지 않음)", () => {
    const p = repo.getPrediction(repo.getCropMarket(ID.apple, ID.garak)!.crop_market_id, 7, repo.getPublishedRelease()?.release_date ?? null)!;
    const patched = createRepository({
      ...V3,
      prediction: V3.prediction.map((x) =>
        x.prediction_id === p.prediction_id
          ? { ...x, daily_predictions: x.daily_predictions.map((d) => (d.date === "2026-11-18" ? { ...d, price_90: null } : d)) }
          : x,
      ),
    });
    const s = buildPredictionScreen({ ...base, selectedDate: "2026-11-18" }, patched, TODAY);
    expect(s.selectedDay).toMatchObject({ kind: "forecast", p90: null });
    expect(s.axis.find((r) => r.date === "2026-11-18")?.p90).toBeNull();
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
  it("거래량 합계: 평균에 쓴 같은 거래일·시장 집합 합산 — 사과 2,754원/kg·70,890kg, 배추 625원/kg·1,343,460kg", () => {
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
    expect(apple.status === "ok" && [formatPrice(apple.avgKg), apple.volumeKg]).toEqual(["2,754", 70890]);
    expect(cabbage.status === "ok" && [formatPrice(cabbage.avgKg), cabbage.volumeKg]).toEqual(["625", 1343460]);
  });
  it("거래량 합계는 유효 가격·양수 거래량 시장만, 다른 날짜는 섞지 않는다", () => {
    const ap = (trade_date: string, actual_avg_price: number | null, trade_volume_kg: number | null) =>
      ({ crop_market_id: "x", trade_date, actual_avg_price, trade_volume_kg, created_at: null, updated_at: null });
    const r = homeWeightedAverage(10, [
      { marketId: "a", rows: [ap("2026-11-13", 30000, 500), ap("2026-11-14", 30000, 100)] },
      { marketId: "b", rows: [ap("2026-11-14", 20000, 300)] },
      { marketId: "c", rows: [ap("2026-11-14", null, 900)] },
      { marketId: "d", rows: [ap("2026-11-14", 25000, 0)] },
    ]);
    expect(r.status === "ok" && r.volumeKg).toBe(400);
  });
});
