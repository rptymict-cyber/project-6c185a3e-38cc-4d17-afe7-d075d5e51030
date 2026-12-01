/** 2026-12-01 지시: 차트 휴장/거래량/극값 규칙, 비교 시장 draft 규칙, 원본 기준값 */
import { describe, expect, it } from "vitest";
import { axisExtrema, buildCalendarAxis, pricePerKg, totalAmount, type AxisRow } from "../calc";
import { canApplyCompareDraft, initialCompareDraft, toggleCompareDraft } from "../compareDraft";
import { createRepository, type MarketOption } from "../repository";
import { buildPredictionScreen } from "../screen";
import { day, ID, V3 } from "./fixtures";

const one = (n: number | null | undefined) => (n == null ? null : Math.round(n * 10) / 10);
const ap = (trade_date: string, actual_avg_price: number | null, trade_volume_kg: number | null) =>
  ({ trade_date, actual_avg_price, trade_volume_kg }) as never;

describe("차트 축: 휴장·누락·거래량 (개발 fixture)", () => {
  const rows = buildCalendarAxis({
    start: "2026-11-10",
    end: "2026-11-14",
    baseDate: "2026-11-12",
    actuals: [ap("2026-11-10", 20000, 0), ap("2026-11-12", 21000, null)],
    daily: [day("2026-11-13", null, { is_market_closed: true }), day("2026-11-14", 22000)],
    closedDates: new Set(["2026-11-11"]),
  });
  const by = Object.fromEntries(rows.map((r) => [r.date, r]));
  it("과거 휴장은 확인된 market_holiday만, 일반 누락은 휴장으로 추정하지 않는다", () => {
    expect(by["2026-11-11"]!.status).toBe("closed");
    expect(by["2026-11-11"]!.actual).toBeNull();
    expect(by["2026-11-13"]!.status).toBe("closed"); // 미래는 is_market_closed
    expect(by["2026-11-13"]!.median).toBeNull();
    expect(by["2026-11-13"]!.p50).toBeNull();
  });
  it("거래량: 실제 0은 0, null은 null, 미래는 없음", () => {
    expect(by["2026-11-10"]!.volumeKg).toBe(0);
    expect(by["2026-11-12"]!.volumeKg).toBeNull();
    expect(by["2026-11-14"]!.volumeKg).toBeNull();
  });
});

const fut = (date: string, median: number | null, status: AxisRow["status"] = median == null ? "noForecast" : "forecast"): AxisRow => ({
  date,
  future: true,
  status,
  actual: null,
  volumeKg: null,
  median,
  p50: null,
  turning: null,
  isTurning: false,
});

describe("차트 최고·최저 (예측 묶음 전체 유효 median)", () => {
  it("동률 날짜를 날짜순으로 모두 보존하고 null·휴장 제외", () => {
    const e = axisExtrema([fut("2026-11-18", 300), fut("2026-11-16", 300), fut("2026-11-17", 100), fut("2026-11-19", null), fut("2026-11-20", null, "closed")]);
    expect(e?.max).toEqual({ value: 300, dates: ["2026-11-16", "2026-11-18"] });
    expect(e?.min).toEqual({ value: 100, dates: ["2026-11-17"] });
    expect(e?.same).toBe(false);
  });
  it("전부 같으면 same, 유효값이 없으면 null", () => {
    expect(axisExtrema([fut("2026-11-16", 5), fut("2026-11-17", 5)])?.same).toBe(true);
    expect(axisExtrema([fut("2026-11-16", null)])).toBeNull();
  });
  it("가락 사과 7일: 최고 11/18 2992.7 · 최저 11/21 2893.6원/kg, 11/22 휴장 null", () => {
    const repo = createRepository(V3);
    const s = buildPredictionScreen(
      { viewpoint: "farmer", cropId: ID.apple, marketId: ID.garak, horizon: 7, quantityKg: 100, selectedDate: null, compareMarketIds: [], compareDates: null },
      repo,
      "2026-12-01",
    );
    const e = axisExtrema(s.axis)!;
    expect([e.max.dates[0], one(pricePerKg(e.max.value, s.unitKg))]).toEqual(["2026-11-18", 2992.7]);
    expect([e.min.dates[0], one(pricePerKg(e.min.value, s.unitKg))]).toEqual(["2026-11-21", 2893.6]);
    const r = Object.fromEntries(s.axis.map((x) => [x.date, x]));
    expect([one(pricePerKg(r["2026-11-13"]!.actual, s.unitKg)), r["2026-11-13"]!.volumeKg]).toEqual([3053.2, 168469]);
    expect(one(pricePerKg(r["2026-11-19"]!.median, s.unitKg))).toBe(2989);
    expect(r["2026-11-19"]!.p50?.map((v) => one(pricePerKg(v, s.unitKg)))).toEqual([2799.4, 3191.5]);
    expect([r["2026-11-22"]!.status, r["2026-11-22"]!.median, r["2026-11-22"]!.p50]).toEqual(["closed", null, null]);
    // 관점 변경은 예측선을 바꾸지 않는다
    const w = buildPredictionScreen(
      { viewpoint: "wholesaler", cropId: ID.apple, marketId: ID.garak, horizon: 7, quantityKg: 100, selectedDate: null, compareMarketIds: [], compareDates: null },
      repo,
      "2026-12-01",
    );
    expect(w.axis.map((x) => x.median)).toEqual(s.axis.map((x) => x.median));
    expect(w.recState.kind === "ok" && totalAmount(w.recState.median, 100, w.unitKg)).toBe(289360);
  });
});

describe("비교 시장 시트 draft", () => {
  const opt = (id: string, supported = true) => ({ market: { market_id: id }, supported }) as unknown as MarketOption;
  const options = [opt("a"), opt("b"), opt("c"), opt("x", false)];
  it("저장값이 비어 있을 때만 현재 지원 시장을 기본값으로, 현재 시장도 미지원이면 빈 draft", () => {
    expect(initialCompareDraft([], "a", options)).toEqual(["a"]);
    expect(initialCompareDraft(["b", "c"], "a", options)).toEqual(["b", "c"]);
    expect(initialCompareDraft([], "x", options)).toEqual([]);
    expect(initialCompareDraft([], null, options)).toEqual([]);
  });
  it("0/1/2/3개 선택: 최대 2곳, 미지원 선택 불가, 0곳은 적용 불가", () => {
    let d: string[] = [];
    expect(canApplyCompareDraft(d)).toBe(false);
    d = toggleCompareDraft(d, "a", options).next;
    expect(canApplyCompareDraft(d)).toBe(true);
    d = toggleCompareDraft(d, "b", options).next;
    expect(d).toEqual(["a", "b"]);
    const third = toggleCompareDraft(d, "c", options);
    expect(third).toEqual({ next: ["a", "b"], limitHit: true });
    expect(toggleCompareDraft(["a"], "x", options).next).toEqual(["a"]);
    expect(toggleCompareDraft(["a"], "a", options).next).toEqual([]);
  });
});
