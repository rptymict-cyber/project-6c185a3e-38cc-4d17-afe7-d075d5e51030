import { describe, expect, it } from "vitest";
import {
  changePct,
  compareCell,
  compareDateAvailability,
  closedRuns,
  formatKgPrice,
  formatPrice,
  formatSignedPrice,
  homeWeightedAverage,
  initialCompareDates,
  latestActualChange,
  pricePerKg,
  rankCompare,
  recommendationState,
  revalidateCompareDates,
  safeExternalUrl,
  safeInternalReturn,
  summarizeMedians,
  totalAmount,
  turningPoints,
  turningLabel,
  validateQuantityKg,
  buildCalendarAxis,
  sourceUnitNotice,
} from "../calc";
import type { ActualPriceRow, PredictionRow } from "../contract";
import { day, findPrediction, ID } from "./fixtures";

const APPLE_GARAK_7 = findPrediction(ID.apple, ID.garak, "2026-11-15", 7);

const ap = (date: string, price: number | null, vol: number | null, cm = "cm"): ActualPriceRow => ({
  crop_market_id: cm,
  trade_date: date,
  actual_avg_price: price,
  trade_volume_kg: vol,
  created_at: null,
  updated_at: null,
});

const pred = (daily: PredictionRow["daily_predictions"], base = "2026-11-15"): PredictionRow => ({
  prediction_id: "p",
  crop_market_id: "cm",
  prediction_base_date: base,
  prediction_horizon: 7,
  actual_price_last_date: "2026-11-14",
  daily_predictions: daily,
  trend_direction: null,
  trend_summary: null,
  created_at: null,
  updated_at: null,
});

describe("가격 표시 (표시 단계에서만 정수 반올림)", () => {
  it("2,992.7원/kg → 2,993, 차액은 부호 유지", () => {
    expect(formatPrice(2992.7)).toBe("2,993");
    expect(formatPrice(2893.4)).toBe("2,893");
    expect(formatPrice(null)).toBe("—");
    expect(formatSignedPrice(29.4)).toBe("+29");
    expect(formatSignedPrice(-1234.6)).toBe("-1,235");
    expect(formatSignedPrice(-0.3)).toBe("0");
  });
  it("수량·거래량 포맷은 반올림하지 않는다", () => {
    expect(formatKgPrice(70890.5)).toBe("70,890.5");
  });
});

describe("연속 휴장 구간", () => {
  it("이웃한 휴장만 한 구간으로, 떨어진 휴장은 따로", () => {
    const st = (x: string) => ({ status: x as "closed" | "actual" });
    expect(closedRuns(["actual", "closed", "closed", "closed", "actual", "closed", "actual", "closed"].map(st))).toEqual([
      [1, 3],
      [5, 5],
      [7, 7],
    ]);
  });
});

describe("kg 환산과 총액", () => {
  it("가락 사과 실제가 29633원/10kg → 2,963.3원/kg", () => {
    expect(formatKgPrice(pricePerKg(29633, 10))).toBe("2,963.3");
  });
  it("농민 추천 11/18 median 29927, 100kg 총액 299,270원", () => {
    expect(totalAmount(29927, 100, 10)).toBe(299270);
  });
  it("유통인 추천 11/21 median 28936, 100kg 총액 289,360원", () => {
    expect(totalAmount(28936, 100, 10)).toBe(289360);
  });
  it("총액은 반올림된 kg가격이 아니라 원본 가격으로 계산", () => {
    // 29633/15 = 1975.533.. → 표시 1,975.5 × 7 = 13828.5 이지만 원본 기준 13829
    expect(totalAmount(29633, 7, 15)).toBe(Math.round((29633 * 7) / 15));
    expect(formatKgPrice(pricePerKg(30000, 10))).toBe("3,000");
  });
  it("단위 무게가 없거나 0이면 계산 불가", () => {
    expect(pricePerKg(29633, null)).toBeNull();
    expect(totalAmount(29633, 100, null)).toBeNull();
  });
});

describe("실제 거래가 등락", () => {
  it("최근 행과 바로 앞 행으로 계산 (일요일 건너뛰기 없음)", () => {
    const c = latestActualChange([ap("2026-11-12", 30000, 1), ap("2026-11-14", 29633, 1)]);
    expect(c.previous?.trade_date).toBe("2026-11-12");
    expect(c.pct).toBeCloseTo(-1.2233, 3);
  });
  it("직전 값 없음·분모 0이면 null", () => {
    expect(latestActualChange([ap("2026-11-14", 29633, 1)]).pct).toBeNull();
    expect(changePct(100, 0)).toBeNull();
  });
});

describe("홈 거래량 가중평균", () => {
  it("같은 거래일·양수 거래량 시장만 가중평균", () => {
    const r = homeWeightedAverage(10, [
      { marketId: "a", rows: [ap("2026-11-13", 20000, 100), ap("2026-11-14", 30000, 100)] },
      { marketId: "b", rows: [ap("2026-11-13", 10000, 300), ap("2026-11-14", 10000, 300)] },
      { marketId: "c", rows: [ap("2026-11-14", 50000, null)] },
      { marketId: "d", rows: [ap("2026-11-14", 50000, 0)] },
      { marketId: "e", rows: [ap("2026-11-12", 99999, 10)] },
    ]);
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.included).toBe(2);
    expect(r.total).toBe(5);
    expect(r.date).toBe("2026-11-14");
    expect(r.avgKg).toBeCloseTo((3000 * 100 + 1000 * 300) / 400);
    expect(r.prevDate).toBe("2026-11-13");
    expect(r.prevAvgKg).toBeCloseTo((2000 * 100 + 1000 * 300) / 400);
  });
  it("모두 거래량 미제공이면 평균가 준비 중", () => {
    const r = homeWeightedAverage(10, [{ marketId: "a", rows: [ap("2026-11-14", 29633, null)] }]);
    expect(r.status).toBe("unavailable");
  });
  it("같은 시장 구성의 직전 공통 거래일이 없으면 등락 계산 불가", () => {
    const r = homeWeightedAverage(10, [
      { marketId: "a", rows: [ap("2026-11-13", 20000, 100), ap("2026-11-14", 30000, 100)] },
      { marketId: "b", rows: [ap("2026-11-14", 10000, 300)] },
    ]);
    expect(r.status === "ok" && r.pct).toBeNull();
  });
});

describe("연속 달력 축", () => {
  it("빠진 날짜를 null로 채우고 휴장/예측 없음/실제를 구분", () => {
    const rows = buildCalendarAxis({
      start: "2026-11-13",
      end: "2026-11-22",
      baseDate: "2026-11-15",
      actuals: [ap("2026-11-14", 29633, null)],
      daily: APPLE_GARAK_7.daily_predictions,
    });
    expect(rows).toHaveLength(10);
    const s = Object.fromEntries(rows.map((r) => [r.date, r.status]));
    expect(s["2026-11-13"]).toBe("noData");
    expect(s["2026-11-14"]).toBe("actual");
    expect(s["2026-11-15"]).toBe("noData"); // 기준일에 가짜 점 없음
    expect(s["2026-11-16"]).toBe("forecast");
    expect(s["2026-11-17"]).toBe("forecast");
    expect(s["2026-11-22"]).toBe("closed");
    expect(rows.find((r) => r.date === "2026-11-16")!.p90).toEqual(APPLE_GARAK_7.daily_predictions.find((d) => d.date === "2026-11-16")!.price_90);
    expect(rows.find((r) => r.date === "2026-11-14")!.volumeKg).toBeNull();
  });
});

describe("기간 요약", () => {
  it("유효 median의 최고/평균/최저, 휴장·null 제외, 동률 날짜 보존", () => {
    const s = summarizeMedians([
      day("2026-11-16", 100),
      day("2026-11-17", 300),
      day("2026-11-18", 300),
      day("2026-11-19", null),
      day("2026-11-20", null, { is_market_closed: true }),
    ])!;
    expect(s.max).toEqual({ value: 300, dates: ["2026-11-17", "2026-11-18"] });
    expect(s.min.value).toBe(100);
    expect(s.avg).toBeCloseTo(700 / 3);
  });
  it("전부 null이면 null", () => {
    expect(summarizeMedians([day("2026-11-16", null)])).toBeNull();
  });
});

describe("흐름 변화(전환점)", () => {
  it("원본 전환점 전체를 날짜순으로 두고 상위 N개로 줄이지 않는다", () => {
    const daily = ["21", "17", "19", "23", "25", "27"].map((d) =>
      day(`2026-11-${d}`, 1, { is_turning_point: true, turning_type: "REBOUND" }),
    );
    const t = turningPoints(daily);
    expect(t).toHaveLength(6);
    expect(t.map((x) => x.date)).toEqual(["2026-11-17", "2026-11-19", "2026-11-21", "2026-11-23", "2026-11-25", "2026-11-27"]);
  });
  it("휴장·예상가 없는 날짜의 전환점은 다른 날짜로 옮기지 않고 제외한다", () => {
    const t = turningPoints([
      day("2026-11-17", 1, { is_turning_point: true, turning_type: "REBOUND" }),
      day("2026-11-18", 1, { is_turning_point: true, turning_type: "ADJUSTMENT", is_market_closed: true }),
      day("2026-11-19", null, { is_turning_point: true, turning_type: "ADJUSTMENT" }),
      day("2026-11-20", 1),
    ]);
    expect(t).toEqual([{ date: "2026-11-17", type: "REBOUND" }]);
  });
  it("원본 유형만 문구로 쓰고, 유형이 없으면 방향을 만들지 않는다", () => {
    expect(turningLabel("REBOUND")).toBe("반등 예상");
    expect(turningLabel("ADJUSTMENT")).toBe("조정 예상");
    expect(turningLabel(null)).toBe("흐름 변화 예상");
  });
});

describe("추천 상태", () => {
  const p = pred(APPLE_GARAK_7.daily_predictions);
  const rec = (date: string | null) => ({
    prediction_id: "p",
    perspective: "FARMER" as const,
    recommended_date: date,
    recommendation_summary: "요약",
    recommendation_content: null,
    recommendation_content_format: "MARKDOWN" as const,
    created_at: null,
    updated_at: null,
  });
  it("행 없음 → 추천 준비 중", () => expect(recommendationState(null, p, "2026-11-17").kind).toBe("none"));
  it("date=null → 추천일 없음 + 요약 유지", () => {
    expect(recommendationState(rec(null), p, "2026-11-17")).toEqual({ kind: "noDate", summary: "요약" });
  });
  it("휴장일 추천 → 가격 정보 없음 (날짜·요약 보존)", () => {
    expect(recommendationState(rec("2026-11-22"), p, "2026-11-17").kind).toBe("noPrice");
  });
  it("실제 현재 날짜(11/30)에서는 11/18 추천이 지난 추천일", () => {
    const s = recommendationState(rec("2026-11-18"), p, "2026-11-30");
    expect(s.kind === "ok" && s.past).toBe(true);
  });
});

describe("출하/매입 비교", () => {
  const a = { marketId: "a", prediction: pred([day("2026-11-18", 30000), day("2026-11-19", null, { is_market_closed: true }), day("2026-11-25", 28000), day("2026-11-26", null, { is_market_closed: true })]) };
  const b = { marketId: "b", prediction: pred([day("2026-11-18", 31000), day("2026-11-19", 29000), day("2026-11-26", null, { is_market_closed: true })]) };

  it("한 시장만 휴장이면 선택 허용, 모든 시장 휴장이면 비활성 + 사유", () => {
    const av = compareDateAvailability([a, b], "2026-11-17");
    expect(av.allowed).toEqual(["2026-11-18", "2026-11-19", "2026-11-25"]);
    expect(av.blocked.get("2026-11-20")).toBeDefined();
  });
  it("지난 날짜는 선택 불가", () => {
    expect(compareDateAvailability([a], "2026-11-20").allowed).toEqual(["2026-11-25"]);
  });
  it("초기 두 날짜: 가장 이른 날 + 7일 이후 가장 이른 유효일", () => {
    expect(initialCompareDates(["2026-11-18", "2026-11-19", "2026-11-25"])).toEqual(["2026-11-18", "2026-11-25"]);
    expect(initialCompareDates(["2026-11-18", "2026-11-19"])).toEqual(["2026-11-18", "2026-11-19"]);
    expect(revalidateCompareDates(["2026-11-18", "2026-12-30"], ["2026-11-18", "2026-11-19"])).toEqual(["2026-11-18", "2026-11-19"]);
  });
  it("농민은 판매금액 내림차순, 유통인은 매입금액 오름차순, 동률 공동 순위", () => {
    const cells = [compareCell(a, "2026-11-18", 100, 10), compareCell(b, "2026-11-18", 100, 10), compareCell(a, "2026-11-19", 100, 10), compareCell(b, "2026-11-19", 100, 10)];
    const f = rankCompare(cells, "FARMER");
    expect(f.cells[0]!.marketId).toBe("b");
    expect(f.cells[0]!.best).toBe(true);
    expect(f.diff).toBe(310000 - 290000);
    expect(f.cells.find((c) => c.state === "closed")!.rank).toBeNull();
    const d = rankCompare(cells, "DISTRIBUTOR");
    expect(d.cells[0]!.total).toBe(290000);
    const tie = rankCompare([compareCell(a, "2026-11-18", 100, 10), compareCell(a, "2026-11-18", 100, 10)], "FARMER");
    expect(tie.cells.map((c) => c.rank)).toEqual([1, 1]);
  });
  it("유효 카드 1개면 순위·차이 없음", () => {
    const r = rankCompare([compareCell(a, "2026-11-18", 100, 10), compareCell(a, "2026-11-19", 100, 10)], "FARMER");
    expect(r.diff).toBeNull();
    expect(r.cells.every((c) => c.rank === null && !c.best)).toBe(true);
  });
});

describe("수량 입력", () => {
  it("0 초과 1,000,000kg 이하, 소수 첫째 자리까지", () => {
    expect(validateQuantityKg("100")).toEqual({ ok: true, value: 100 });
    expect(validateQuantityKg("12.5")).toEqual({ ok: true, value: 12.5 });
    expect(validateQuantityKg("1000000").ok).toBe(true);
    expect(validateQuantityKg("").ok).toBe(false);
    expect(validateQuantityKg("0").ok).toBe(false);
    expect(validateQuantityKg("-3").ok).toBe(false);
    expect(validateQuantityKg("1000000.1").ok).toBe(false);
    expect(validateQuantityKg("1.25").ok).toBe(false);
  });
});

describe("링크·단위 안내", () => {
  it("외부 링크는 http/https만", () => {
    expect(safeExternalUrl("https://x.kr/a")).toBe("https://x.kr/a");
    expect(safeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(safeExternalUrl("not a url")).toBeNull();
  });
  it("return은 내부 /prediction 경로만", () => {
    expect(safeInternalReturn("/prediction?x=1")).toBe("/prediction?x=1");
    expect(safeInternalReturn("//evil.com")).toBeNull();
    expect(safeInternalReturn("https://evil.com/prediction")).toBeNull();
    expect(safeInternalReturn("/settings")).toBeNull();
  });
  it("거래단위 메타데이터가 없으면 원문 단위 확인 필요", () => {
    expect(sourceUnitNotice({ trade_unit: null, trade_unit_kg: 10 })).toBe("원문 단위 확인 필요");
    expect(sourceUnitNotice({ trade_unit: "상자", trade_unit_kg: 10 })).toBe("리포트 가격은 10kg 상자 기준이에요");
    expect(sourceUnitNotice({ trade_unit: "그물망", trade_unit_kg: 10 }, "추천 내용")).toBe("추천 내용 가격은 10kg 그물망 기준이에요");
  });
});

import { kstFull, kstShort } from "../dates";
describe("timestamp 표시 (Asia/Seoul)", () => {
  it("원본 표기 '2026-11-15 06:40:00+09'를 하루 밀림 없이 표시", () => {
    expect(kstShort("2026-11-15 06:40:00+09")).toBe("11/15 06:40");
    expect(kstFull("2026-11-15T00:30:00+09:00")).toBe("2026.11.15 00:30");
  });
});
