import { describe, expect, it } from "vitest";
import { createRepository } from "@/features/prediction/data/repository";
import { V3 } from "@/features/prediction/data/__tests__/fixtures";
import { buildStatsView, compareKpi } from "../statsData";

const repo = createRepository(V3);
const published = repo.getPublishedRelease()!.release_date;
const day = { itemId: "0601", varietyId: "ALL", markets: ["서울가락"], period: "day" as const };

function rawRows(cropName: string, marketName: string) {
  const crop = V3.crop.find((c) => c.crop_name === cropName)!;
  const market = V3.market.find((m) => m.market_name === marketName)!;
  const cm = V3.crop_market.find((c) => c.crop_id === crop.crop_id && c.market_id === market.market_id)!;
  const rows = V3.actual_price
    .filter((r) => r.crop_market_id === cm.crop_market_id && r.trade_date < published)
    .sort((a, b) => (a.trade_date < b.trade_date ? -1 : 1));
  return { crop, rows };
}

describe("통계: 틸다 일별 실제 거래 자료", () => {
  it("개별 시장 하나: 모든 거래일의 원/kg·거래량(t)이 원본과 일치하고 날짜 오름차순", () => {
    const { crop, rows } = rawRows("사과", "서울 가락시장");
    const v = buildStatsView(repo, day);
    expect(v.points.map((p) => p.date)).toEqual(rows.map((r) => r.trade_date));
    rows.forEach((r, i) => {
      expect(v.points[i]!["서울가락"]).toBe(r.actual_avg_price! / crop.trade_unit_kg!);
      expect(v.points[i]!.volume).toBe(r.trade_volume_kg! / 1000);
    });
    expect(v.firstDate).toBe(rows[0]!.trade_date);
    expect(v.lastDate).toBe(rows[rows.length - 1]!.trade_date);
  });

  it("복수 시장: 가격선은 시장별 원본, 거래량 막대는 합산·대체 없이 비운다", () => {
    const a = rawRows("양파", "서울 가락시장");
    const b = rawRows("양파", "부산 엄궁시장");
    const v = buildStatsView(repo, { ...day, itemId: "1201", markets: ["서울가락", "부산엄궁"] });
    const last = v.points[v.points.length - 1]!;
    expect(last["서울가락"]).toBe(a.rows[a.rows.length - 1]!.actual_avg_price! / a.crop.trade_unit_kg!);
    expect(last["부산엄궁"]).toBe(b.rows[b.rows.length - 1]!.actual_avg_price! / b.crop.trade_unit_kg!);
    expect(v.points.every((p) => p.volume === undefined)).toBe(true);
  });

  it("전국·대응 없는 시장·품목·특정 품종·월별·연도별은 값을 만들지 않는다", () => {
    for (const cond of [
      { ...day, markets: ["전국"] },
      { ...day, markets: ["광주각화"] },
      { ...day, itemId: "0602" },
      { ...day, varietyId: "060103" },
      { ...day, itemId: "1209", varietyId: "ALL" }, // 마늘 전체는 깐마늘 기준 자료와 다름
      { ...day, period: "month" as const },
      { ...day, period: "year" as const },
    ]) {
      const v = buildStatsView(repo, cond);
      expect(v.points).toEqual([]);
      expect(v.firstDate).toBeNull();
    }
    expect(buildStatsView(repo, { ...day, itemId: "1209", varietyId: "120906" }).points.length).toBeGreaterThan(0);
  });

  it("헤드라인·비교·산지·시장 비율·등급은 근거가 없어 비어 있다", () => {
    const v = buildStatsView(repo, day);
    expect(v.headlineKgPrice).toBeNull();
    expect(v.kpis.map((k) => k.label)).toEqual(["전일 대비", "전주 동일 대비", "전년 동일 대비"]);
    expect(v.kpis.every((k) => k.delta === null && k.pct === null)).toBe(true);
    expect([v.originShare, v.marketShare, v.grades]).toEqual([[], [], []]);
  });

  it("비교값: 차액=P−B, 등락률=(P−B)÷B×100, B가 없거나 0 이하이면 비운다", () => {
    expect(compareKpi("x", 1100, 1000)).toMatchObject({ delta: 100, pct: 10 });
    for (const b of [null, 0, -5]) expect(compareKpi("x", 1100, b)).toMatchObject({ delta: null, pct: null });
  });

  it("품목 기준 무게가 없거나 0이면 원/kg을 만들지 않는다", () => {
    for (const kg of [null, 0]) {
      const ds = { ...V3, crop: V3.crop.map((c) => (c.crop_name === "사과" ? { ...c, trade_unit_kg: kg } : c)) };
      expect(buildStatsView(createRepository(ds), day).points).toEqual([]);
    }
  });

  it("가격이 없는 거래일은 다른 날짜 값으로 채우지 않고, 실제 거래량 0은 0으로 남는다", () => {
    const { rows } = rawRows("사과", "서울 가락시장");
    const target = rows[rows.length - 1]!;
    const ds = { ...V3, actual_price: V3.actual_price.map((r) => (r === target ? { ...r, actual_avg_price: null, trade_volume_kg: 0 } : r)) };
    const last = buildStatsView(createRepository(ds), day).points.at(-1)!;
    expect(last.date).toBe(target.trade_date);
    expect("서울가락" in last).toBe(false);
    expect(last.volume).toBe(0);
  });
});
