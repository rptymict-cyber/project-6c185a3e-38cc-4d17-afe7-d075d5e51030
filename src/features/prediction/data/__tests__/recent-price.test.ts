import { describe, expect, it } from "vitest";
import { createRepository } from "../repository";
import { buildRecentPrice } from "../recentPrice";
import { V3 } from "./fixtures";

const repo = createRepository(V3);
const cropId = (n: string) => V3.crop.find((c) => c.crop_name === n)!.crop_id;
const marketId = (n: string) => V3.market.find((m) => m.market_name === n)!.market_id;
const published = repo.getPublishedRelease()!.release_date;

/** 원본 actual_price에서 직접 찾은 최근 유효 행 */
function rawLatest(crop: string, market: string) {
  const cm = V3.crop_market.find((c) => c.crop_id === cropId(crop) && c.market_id === marketId(market))!;
  const rows = V3.actual_price
    .filter((r) => r.crop_market_id === cm.crop_market_id && r.trade_date < published && r.actual_avg_price != null)
    .sort((a, b) => (a.trade_date < b.trade_date ? -1 : 1));
  return { last: rows[rows.length - 1]!, prev: rows[rows.length - 2]! };
}

describe("최근 시세 보기: 틸다 실제 거래가격 원본", () => {
  for (const market of ["서울 가락시장", "서울 강서시장", "구리 농수산물시장"]) {
    it(`사과 × ${market}: 해당 조합의 최근 실제 거래일·가격·거래량`, () => {
      const v = buildRecentPrice(repo, cropId("사과"), marketId(market));
      expect(v.status).toBe("ok");
      if (v.status !== "ok") return;
      const { last, prev } = rawLatest("사과", market);
      expect(v.market.market_name).toBe(market);
      expect(v.latest).toEqual(last);
      expect(v.previous).toEqual(prev);
      const unit = v.crop.trade_unit_kg!;
      expect(v.latestKg).toBeCloseTo(last.actual_avg_price! / unit, 10);
      expect(v.pct).toBeCloseTo(((last.actual_avg_price! - prev.actual_avg_price!) / prev.actual_avg_price!) * 100, 10);
      expect(v.latest!.trade_date < published).toBe(true);
    });
  }
  it("시장·품목이 다르면 다른 원본 행을 쓴다 (전체시장·다른 시장으로 섞지 않음)", () => {
    const a = buildRecentPrice(repo, cropId("사과"), marketId("서울 강서시장"));
    const b = buildRecentPrice(repo, cropId("사과"), marketId("서울 가락시장"));
    const c = buildRecentPrice(repo, cropId("배추"), marketId("서울 강서시장"));
    if (a.status !== "ok" || b.status !== "ok" || c.status !== "ok") throw new Error("expected ok");
    const cmOf = (v: typeof a) => v.historyDesc.map((r) => r.crop_market_id);
    expect(new Set(cmOf(a)).size).toBe(1);
    expect(cmOf(a)[0]).not.toBe(cmOf(b)[0]);
    expect(cmOf(a)[0]).not.toBe(cmOf(c)[0]);
  });
  it("예측값을 실제 가격으로 쓰지 않는다", () => {
    const v = buildRecentPrice(repo, cropId("사과"), marketId("서울 가락시장"));
    if (v.status !== "ok") throw new Error("expected ok");
    const actualPrices = new Set(V3.actual_price.map((r) => r.actual_avg_price));
    for (const r of v.historyDesc) expect(actualPrices.has(r.actual_avg_price)).toBe(true);
    expect(v.historyDesc.every((r) => "actual_price_id" in r || "trade_date" in r)).toBe(true);
  });
  it("조합이 없으면 다른 시장으로 대체하지 않고 확인 불가", () => {
    expect(buildRecentPrice(repo, cropId("사과"), "없는-시장").status).toBe("notFound");
    expect(buildRecentPrice(repo, undefined, marketId("서울 강서시장")).status).toBe("notFound");
  });
});

describe("최근 시세 보기: 자료 없음·직전 없음·분모 0", () => {
  const apple = cropId("사과");
  const garak = marketId("서울 가락시장");
  const cm = V3.crop_market.find((c) => c.crop_id === apple && c.market_id === garak)!;
  const row = (date: string, price: number | null, vol: number | null) => ({
    crop_market_id: cm.crop_market_id, trade_date: date, actual_avg_price: price, trade_volume_kg: vol, created_at: null, updated_at: null,
  });
  const repoWith = (rows: ReturnType<typeof row>[]) => createRepository({ ...V3, actual_price: rows });

  it("거래 행이 없으면 빈 상태", () => {
    expect(buildRecentPrice(repoWith([]), apple, garak).status).toBe("noData");
  });
  it("직전 거래일이 없으면 등락 없음, 거래량 0은 원본 그대로", () => {
    const v = buildRecentPrice(repoWith([row("2026-11-14", 30000, 0)]), apple, garak);
    if (v.status !== "ok") throw new Error("expected ok");
    expect(v.previous).toBeNull();
    expect(v.diffKg).toBeNull();
    expect(v.pct).toBeNull();
    expect(v.latest!.trade_volume_kg).toBe(0);
  });
  it("직전 가격 0이면 등락률 null, 가격 없는 최신 행은 건너뛴다", () => {
    const v = buildRecentPrice(repoWith([row("2026-11-12", 0, 10), row("2026-11-13", 30000, null), row("2026-11-14", null, 5)]), apple, garak);
    if (v.status !== "ok") throw new Error("expected ok");
    expect(v.latest!.trade_date).toBe("2026-11-13");
    expect(v.pct).toBeNull();
    expect(v.historyDesc.map((r) => r.trade_date)).toEqual(["2026-11-14", "2026-11-13", "2026-11-12"]);
  });
  it("공개 기준일 이후 행은 최근 시세에 쓰지 않는다", () => {
    const v = buildRecentPrice(repoWith([row("2026-11-14", 30000, 1), row(published, 99999, 1)]), apple, garak);
    if (v.status !== "ok") throw new Error("expected ok");
    expect(v.latest!.trade_date).toBe("2026-11-14");
  });
});
