import { afterEach, describe, expect, it } from "vitest";
import { predictionToday, TEST_SCENARIO_DATE } from "../clock";
import { createRepository } from "../repository";
import { buildPredictionScreen } from "../screen";
import { articles, fixtureDataset, ID, V3 } from "./fixtures";

const g = globalThis as { __AGDICT_TEST_TODAY__?: unknown };

describe("화면의 오늘 = 실제 한국 날짜", () => {
  afterEach(() => {
    delete g.__AGDICT_TEST_TODAY__;
  });
  it("주입이 없으면 고정 시나리오 날짜가 아니라 한국 날짜를 쓴다", () => {
    // 2026-11-30 16:00 UTC = 2026-12-01 01:00 KST
    expect(predictionToday(new Date("2026-11-30T16:00:00Z"))).toBe("2026-12-01");
    expect(predictionToday(new Date("2026-11-30T07:35:00Z"))).toBe("2026-11-30");
  });
  it("테스트 주입값이 있을 때만 그 날짜를 쓴다", () => {
    g.__AGDICT_TEST_TODAY__ = TEST_SCENARIO_DATE;
    expect(predictionToday(new Date("2026-11-30T07:35:00Z"))).toBe("2026-11-17");
    g.__AGDICT_TEST_TODAY__ = "잘못된 값";
    expect(predictionToday(new Date("2026-11-30T07:35:00Z"))).toBe("2026-11-30");
  });
});

const repo = createRepository(V3);
const input = {
  viewpoint: "farmer" as const,
  cropId: ID.apple,
  marketId: ID.garak,
  horizon: 7 as const,
  quantityKg: 100,
  selectedDate: null,
  compareMarketIds: [],
  compareDates: null,
};

describe("실제 날짜에서 지난 예측·추천 상태 (원본 날짜는 그대로)", () => {
  it("11/30 기준 7일 예측은 종료, 추천일은 지난 추천일", () => {
    const s = buildPredictionScreen(input, repo, "2026-11-30");
    expect(s.prediction?.prediction_base_date).toBe("2026-11-15");
    expect(s.predictionEnded).toBe(true);
    expect(s.recState.kind === "ok" || s.recState.kind === "noPrice" ? s.recState.past : null).toBe(true);
  });
  it("같은 원본이 테스트 시계(11/17)에서는 진행 중 예측·유효 추천", () => {
    const s = buildPredictionScreen(input, repo, "2026-11-17");
    expect(s.predictionEnded).toBe(false);
    expect(s.recState.kind === "ok" || s.recState.kind === "noPrice" ? s.recState.past : null).toBe(false);
  });
  it("비교 날짜는 오늘 이후만 허용 (원본 30일 예측 범위 안)", () => {
    const s = buildPredictionScreen(input, repo, "2026-11-30");
    expect(s.compare?.availability.allowed.every((d) => d >= "2026-11-30")).toBe(true);
  });
});

describe("참고자료 50개씩 조회", () => {
  const ds = fixtureDataset();
  ds.article = [...ds.article, ...articles(120)];
  const r = createRepository(ds);
  const ids = [...articles(120).map((a) => a.article_id), "없는-id"];
  it("원본 순서로 50개씩, 끝이면 hasMore=false, 미해결 ID는 전체 기준으로 센다", () => {
    const p1 = r.pageReferencedArticles(ids, { limit: 50, offset: 0 });
    expect(p1.items).toHaveLength(50);
    expect(p1.items[0]?.id).toBe("fx-art-000");
    expect(p1.hasMore).toBe(true);
    expect(p1.missingTotal).toBe(1);
    const p3 = r.pageReferencedArticles(ids, { limit: 50, offset: 100 });
    expect(p3.items).toHaveLength(21);
    expect(p3.items[20]).toEqual({ id: "없는-id", article: null });
    expect(p3.hasMore).toBe(false);
  });
});
