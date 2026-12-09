import { describe, expect, it } from "vitest";
import { createRepository } from "@/features/prediction/data/repository";
import { V3 } from "@/features/prediction/data/__tests__/fixtures";
import { NO_FAVORITE_QUOTE, favoriteUnitKg, resolveFavoriteQuote } from "../favoriteQuote";

const repo = createRepository(V3);
const published = repo.getPublishedRelease()!.release_date;

/** 원본 actual_price에서 직접 찾은 최근 유효 행 2개 */
function raw(cropName: string, marketName: string) {
  const crop = V3.crop.find((c) => c.crop_name === cropName)!;
  const market = V3.market.find((m) => m.market_name === marketName)!;
  const cm = V3.crop_market.find((c) => c.crop_id === crop.crop_id && c.market_id === market.market_id)!;
  const rows = V3.actual_price
    .filter((r) => r.crop_market_id === cm.crop_market_id && r.trade_date < published && r.actual_avg_price != null)
    .sort((a, b) => (a.trade_date < b.trade_date ? -1 : 1));
  return { crop, last: rows[rows.length - 1]!, prev: rows[rows.length - 2]! };
}

const CASES = [
  ["0601", "사과", "seoul-garak", "서울 가락시장", "10kg 기준"],
  ["1101", "무", "seoul-garak", "서울 가락시장", "20kg 기준"],
  ["1201", "양파", "busan-eomgung", "부산 엄궁시장", "5kg 기준"],
  ["1209", "마늘", "seoul-garak", "서울 가락시장", "1kg 기준", "120906"],
] as const;

describe("즐겨찾기 시세: 틸다 실제 거래 자료", () => {
  for (const [itemId, cropName, marketId, marketName, unit, variety] of CASES) {
    it(`${cropName} × ${marketName} (${unit}): 원본 가격·무게·거래일과 일치`, () => {
      const { crop, last, prev } = raw(cropName, marketName);
      const q = resolveFavoriteQuote(repo, { cropId: itemId, varietyId: variety ?? `${itemId}:ALL`, marketId, unit });
      const perKg = last.actual_avg_price! / crop.trade_unit_kg!;
      expect(q.kgPrice).toBe(perKg);
      expect(q.unitPrice).toBe(perKg * favoriteUnitKg(unit)!);
      expect(q.tradeDate).toBe(last.trade_date);
      expect(q.previousTradeDate).toBe(prev.trade_date);
      expect(q.changeRate).toBeCloseTo(((last.actual_avg_price! - prev.actual_avg_price!) / prev.actual_avg_price!) * 100, 10);
      expect(q.volumeTon).toBe(last.trade_volume_kg! / 1000);
    });
  }

  it("틸다 마늘은 깐마늘 기준: 마늘 전체·다른 품종·예전 품목 ID와는 연결하지 않는다", () => {
    const base = { cropId: "1209", marketId: "seoul-garak", unit: "1kg 기준" };
    for (const varietyId of ["1209:ALL", "ALL", undefined, "120901", "120941", "120916"]) {
      expect(resolveFavoriteQuote(repo, { ...base, varietyId })).toEqual(NO_FAVORITE_QUOTE);
    }
    expect(resolveFavoriteQuote(repo, { cropId: "garlic", marketId: "seoul-garak", unit: "1kg 기준" })).toEqual(NO_FAVORITE_QUOTE);
  });

  it("전체 시장은 서울가락 등 다른 시장 값으로 채우지 않는다", () => {
    expect(resolveFavoriteQuote(repo, { cropId: "0601", varietyId: "0601:ALL", marketId: "all", unit: "10kg 기준" })).toEqual(NO_FAVORITE_QUOTE);
  });

  it("대응 없는 품목·시장 ID는 연결하지 않는다", () => {
    expect(resolveFavoriteQuote(repo, { cropId: "0602", varietyId: "0602:ALL", marketId: "seoul-garak", unit: "10kg 기준" })).toEqual(NO_FAVORITE_QUOTE);
    expect(resolveFavoriteQuote(repo, { cropId: "19I9", varietyId: "19I9:ALL", marketId: "seoul-garak", unit: "10kg 기준" })).toEqual(NO_FAVORITE_QUOTE);
    expect(resolveFavoriteQuote(repo, { cropId: "0601", varietyId: "0601:ALL", marketId: "gwangju-gakhwa", unit: "10kg 기준" })).toEqual(NO_FAVORITE_QUOTE);
  });

  it("특정 품종·법인·산지·등급 조건은 품목·시장 평균으로 대신 채우지 않는다", () => {
    const base = { cropId: "0601", marketId: "seoul-garak", unit: "10kg 기준" };
    expect(resolveFavoriteQuote(repo, { ...base, varietyId: "060103" })).toEqual(NO_FAVORITE_QUOTE);
    expect(resolveFavoriteQuote(repo, { ...base, varietyId: "0601:ALL", corporationId: "동화청과" })).toEqual(NO_FAVORITE_QUOTE);
    expect(resolveFavoriteQuote(repo, { ...base, varietyId: "0601:ALL", originId: "경북 청송" })).toEqual(NO_FAVORITE_QUOTE);
    expect(resolveFavoriteQuote(repo, { ...base, varietyId: "0601:ALL", grade: "특" })).toEqual(NO_FAVORITE_QUOTE);
  });

  it("선택 단위의 kg 무게를 모르면 1kg으로 가정하지 않고 단위 가격만 비운다", () => {
    expect(favoriteUnitKg("상자")).toBeNull();
    expect(favoriteUnitKg("0kg 기준")).toBeNull();
    const q = resolveFavoriteQuote(repo, { cropId: "0601", varietyId: "0601:ALL", marketId: "seoul-garak", unit: "상자" });
    expect(q.unitPrice).toBeNull();
    expect(q.kgPrice).not.toBeNull();
  });

  it("품목 기준 무게가 없거나 0이면 원/kg·단위 가격을 만들지 않는다", () => {
    for (const kg of [null, 0]) {
      const ds = { ...V3, crop: V3.crop.map((c) => (c.crop_name === "사과" ? { ...c, trade_unit_kg: kg } : c)) };
      const q = resolveFavoriteQuote(createRepository(ds), { cropId: "0601", varietyId: "0601:ALL", marketId: "seoul-garak", unit: "10kg 기준" });
      expect(q).toEqual(NO_FAVORITE_QUOTE);
    }
  });

  it("비교값이 없거나 0이면 등락률을 0%로 대체하지 않는다", () => {
    const { last, prev } = raw("사과", "서울 가락시장");
    const only = { ...V3, actual_price: V3.actual_price.filter((r) => r === last) };
    const q1 = resolveFavoriteQuote(createRepository(only), { cropId: "0601", varietyId: "0601:ALL", marketId: "seoul-garak", unit: "10kg 기준" });
    expect(q1.kgPrice).not.toBeNull();
    expect(q1.changeRate).toBeNull();
    expect(q1.previousTradeDate).toBeNull();
    const zero = { ...V3, actual_price: V3.actual_price.map((r) => (r === prev ? { ...r, actual_avg_price: 0 } : r)) };
    const q2 = resolveFavoriteQuote(createRepository(zero), { cropId: "0601", varietyId: "0601:ALL", marketId: "seoul-garak", unit: "10kg 기준" });
    expect(q2.changeRate).toBeNull();
  });

  it("거래량이 없으면 거래량을 만들지 않는다", () => {
    const { last } = raw("사과", "서울 가락시장");
    const ds = { ...V3, actual_price: V3.actual_price.map((r) => (r === last ? { ...r, trade_volume_kg: null } : r)) };
    expect(resolveFavoriteQuote(createRepository(ds), { cropId: "0601", varietyId: "0601:ALL", marketId: "seoul-garak", unit: "10kg 기준" }).volumeTon).toBeNull();
  });
});
