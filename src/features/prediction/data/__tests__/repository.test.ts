import { describe, expect, it } from "vitest";
import { createRepository } from "../repository";
import { buildPredictionScreen } from "../screen";
import { migrateViewState, QUANTITY_REENTRY_NOTICE } from "../migrate";
import { articles, fixtureDataset, findPrediction, ID, V3 } from "./fixtures";
import { normalizeDataset } from "../normalize";
import { totalAmount } from "../calc";

const repo = createRepository(V3);
const base = {
  viewpoint: "farmer" as const,
  cropId: ID.apple,
  marketId: ID.garak,
  horizon: 7 as const,
  quantityKg: 100,
  selectedDate: null,
  compareMarketIds: [],
  compareDates: null,
};
const T = "2026-11-17";

describe("SQL v3 원본 적재", () => {
  it("모든 테이블 행 수 보존", () => {
    expect(V3.crop).toHaveLength(5);
    expect(V3.market).toHaveLength(5);
    expect(V3.crop_market).toHaveLength(25);
    expect(V3.prediction).toHaveLength(339);
    expect(V3.prediction_recommendation).toHaveLength(678);
    expect(V3.prediction_report).toHaveLength(334);
    expect(V3.actual_price).toHaveLength(7515);
    expect(V3.article).toHaveLength(10);
    expect(V3.market_holiday).toHaveLength(347);
    expect(V3.market_weather).toHaveLength(25);
    expect(V3.data_release).toHaveLength(7);
  });
  it("전체 9,290행 · 배열 필드는 실제 JSON 배열 · FK 연결 해소", () => {
    const total = Object.values(V3).reduce((n, rows) => n + rows.length, 0);
    expect(total).toBe(9290);
    expect(V3.prediction.every((p) => Array.isArray(p.daily_predictions))).toBe(true);
    expect(V3.prediction.reduce((n, p) => n + p.daily_predictions.length, 0)).toBe(5763);
    expect(V3.market_weather.reduce((n, w) => n + w.daily_weathers.length, 0)).toBe(300);
    const cm = new Set(V3.crop_market.map((c) => c.crop_market_id));
    const pid = new Set(V3.prediction.map((p) => p.prediction_id));
    const aid = new Set(V3.article.map((a) => a.article_id));
    expect(V3.actual_price.every((a) => cm.has(a.crop_market_id))).toBe(true);
    expect(V3.prediction.every((p) => cm.has(p.crop_market_id))).toBe(true);
    expect(V3.prediction_recommendation.every((r) => pid.has(r.prediction_id))).toBe(true);
    expect(V3.prediction_report.every((r) => pid.has(r.prediction_id) && r.referenced_article_ids.every((id) => aid.has(id)))).toBe(true);
  });
  it("품목 기준단위: 사과10·배추10·무20·양파15·마늘20kg", () => {
    expect(repo.listCrops().map((c) => [c.crop_name, c.trade_unit_kg])).toEqual([
      ["사과", 10],
      ["배추", 10],
      ["무", 20],
      ["양파", 15],
      ["마늘", 20],
    ]);
  });
});

describe("공개 기준 (2026-11-17 시나리오)", () => {
  it("11/16 FAILED, 11/17 RUNNING이어도 마지막 COMPLETED 11/15 유지", () => {
    expect(repo.getPublishedRelease()?.release_date).toBe("2026-11-15");
    const s = buildPredictionScreen(base, repo, T);
    expect(s.newerRunning).toBe(true);
    expect(s.prediction?.prediction_base_date).toBe("2026-11-15");
  });
  it("COMPLETED가 없으면 공개된 예측 데이터 없음", () => {
    const ds = fixtureDataset();
    ds.data_release = ds.data_release.filter((r) => r.release_status !== "COMPLETED");
    const s = buildPredictionScreen(base, createRepository(ds), T);
    expect(s.comboState).toBe("noRelease");
  });
  it("무×부산엄궁은 11/15 예측이 없어 11/14 최신 예측을 이전 기준으로 사용", () => {
    const s = buildPredictionScreen({ ...base, cropId: ID.radish, marketId: ID.busan }, repo, T);
    expect(s.prediction?.prediction_base_date).toBe("2026-11-14");
    expect(s.predictionIsPrevious).toBe(true);
  });
  it("실제가는 공개 기준일 이전 거래만", () => {
    const s = buildPredictionScreen(base, repo, T);
    expect(s.actuals.every((a) => a.trade_date < "2026-11-15")).toBe(true);
    expect(s.latestChange.latest?.trade_date).toBe("2026-11-14");
    expect(s.latestChange.previous?.trade_date).toBe("2026-11-13");
  });
});

describe("가락 사과 7일 (SQL 검증값)", () => {
  const s = buildPredictionScreen(base, repo, T);
  it("반영 실제일 11/14 · 실제가 29,633원/10kg", () => {
    expect(s.prediction?.actual_price_last_date).toBe("2026-11-14");
    expect(s.reflected?.actual_avg_price).toBe(29633);
  });
  it("농민 추천 11/18 median 29,927 → 100kg 299,270원", () => {
    expect(s.recState.kind === "ok" && [s.recState.date, s.recState.median]).toEqual(["2026-11-18", 29927]);
    expect(totalAmount(29927, 100, s.unitKg)).toBe(299270);
  });
  it("유통인 추천 11/21 median 28,936 → 100kg 289,360원, 예측선은 동일", () => {
    const d = buildPredictionScreen({ ...base, viewpoint: "wholesaler" }, repo, T);
    expect(d.recState.kind === "ok" && [d.recState.date, d.recState.median]).toEqual(["2026-11-21", 28936]);
    expect(totalAmount(28936, 100, d.unitKg)).toBe(289360);
    expect(d.axis).toEqual(s.axis);
  });
  it("11/16 median 29,778 · 화면 범위는 price_90 [25910,34224] · 원본 price_50 보존", () => {
    const x = buildPredictionScreen({ ...base, selectedDate: "2026-11-16" }, repo, T);
    expect(x.selectedDay).toEqual({ kind: "forecast", median: 29778, p90: [25910, 34224] });
    const raw = x.prediction?.daily_predictions.find((d) => d.date === "2026-11-16");
    expect(raw?.price_90).toEqual([25910, 34224]);
    expect(raw?.price_50).toEqual([28128, 31525]);
    expect(x.recState.kind === "ok" && x.recState.date).toBe("2026-11-18");
  });
  it("11/22는 휴장 · 세 가격 null", () => {
    const x = buildPredictionScreen({ ...base, selectedDate: "2026-11-22" }, repo, T);
    expect(x.selectedDay.kind).toBe("closed");
    expect(x.axis.find((r) => r.date === "2026-11-22")?.status).toBe("closed");
  });
  it("실제 현재 날짜(11/30)에는 7일 예측 종료·지난 추천일", () => {
    const x = buildPredictionScreen(base, repo, "2026-11-30");
    expect(x.predictionEnded).toBe(true);
    expect(x.recState.kind === "ok" && x.recState.past).toBe(true);
  });
  it("7·14·30일은 각각 별도 prediction_id", () => {
    const ids = [7, 14, 30].map((h) => findPrediction(ID.apple, ID.garak, "2026-11-15", h).prediction_id);
    expect(new Set(ids).size).toBe(3);
  });
});

describe("지원 여부·추천 없음·리포트", () => {
  it("마늘×대구북부는 예측 미지원", () => {
    expect(buildPredictionScreen({ ...base, cropId: ID.garlic, marketId: ID.daegu }, repo, T).comboState).toBe("unsupported");
  });
  it("추천일 null 행은 추천일 없음 + 제공 요약", () => {
    const rec = V3.prediction_recommendation.find((r) => r.recommended_date === null)!;
    expect(rec.recommendation_summary.length).toBeGreaterThan(0);
  });
  it("리포트 없는 사과×대구북부 30일(11/15)은 같은 조합·기간의 이전 리포트를 이전 기준으로", () => {
    const p = findPrediction(ID.apple, ID.daegu, "2026-11-15", 30);
    const r = repo.getReportFor(p);
    expect(r?.isPrevious).toBe(true);
    expect(r?.owner.prediction_base_date).toBe("2026-11-14");
    expect(r?.owner.prediction_horizon).toBe(30);
    expect(r?.owner.crop_market_id).toBe(p.crop_market_id);
  });
  it("현재 예측 리포트가 있으면 그 리포트", () => {
    const p = findPrediction(ID.apple, ID.garak, "2026-11-15", 7);
    expect(repo.getReportFor(p)?.isPrevious).toBe(false);
  });
});

describe("공공 보고서 목록", () => {
  it("원본 10건: 발행일 내림차순·동일 날짜 article_id 정렬", () => {
    const p = repo.listArticles({ limit: 50, offset: 0 });
    expect(p.items).toHaveLength(10);
    expect(p.hasMore).toBe(false);
    for (let i = 1; i < p.items.length; i++) {
      const a = p.items[i - 1]!;
      const b = p.items[i]!;
      expect(a.published_date > b.published_date || (a.published_date === b.published_date && a.article_id < b.article_id)).toBe(true);
    }
  });
  it("50건 초과 시 50건 단위 페이지 (개발 검증용 fixture)", () => {
    const ds = fixtureDataset();
    ds.article = articles(120);
    const r = createRepository(ds);
    expect(r.listArticles({ limit: 50, offset: 0 }).items).toHaveLength(50);
    const last = r.listArticles({ limit: 50, offset: 100 });
    expect(last.items).toHaveLength(20);
    expect(last.hasMore).toBe(false);
  });
  it("참조 ID 일부 미해결 시 알 수 있는 항목은 유지", () => {
    const real = V3.article[0]!.article_id;
    const res = repo.resolveArticles([real, "00000000-0000-0000-0000-000000000000"]);
    expect(res.found).toHaveLength(1);
    expect(res.missing).toBe(1);
  });
});

describe("저장 상태 이관 (v4 → v5)", () => {
  it("10일은 7일, 등급 제거, kg 유지, 확인된 ID만 UUID로 매핑", () => {
    const s = migrateViewState(
      { selectedCropId: "apple", marketId: "seoul-garak", selectedRangeDays: 10, selectedGrade: "특", quantityBoxes: 250, quantityUnit: "kg" },
      4,
    );
    expect(s.horizon).toBe(7);
    expect(s.cropId).toBe(ID.apple);
    expect(s.marketId).toBe(ID.garak);
    expect(s.quantityKg).toBe(250);
    expect("selectedGrade" in s).toBe(false);
  });
  it("톤은 kg로 환산", () => {
    expect(migrateViewState({ quantityBoxes: 2, quantityUnit: "ton" }, 4).quantityKg).toBe(2000);
  });
  it("상자·개는 재입력 안내", () => {
    const s = migrateViewState({ quantityBoxes: 15, quantityUnit: "box" }, 4);
    expect(s.quantityKg).toBeNull();
    expect(s.quantityNotice).toBe(QUANTITY_REENTRY_NOTICE);
  });
  it("모르는 시장은 다른 시장으로 바꾸지 않고 비움", () => {
    const s = migrateViewState({ selectedCropId: "apple", marketId: "gwangju-gakhwa" }, 4);
    expect(s.marketId).toBeNull();
    expect(s.idNotice).not.toBeNull();
  });
});

describe("원본 정규화", () => {
  it("알 수 없는 키는 버리고 값과 null은 보존", () => {
    const ds = normalizeDataset({ crop: [{ crop_id: "u-1", crop_name: "사과", trade_unit_kg: 10, extra: 1 }] });
    expect(ds.crop[0]).toEqual({ crop_id: "u-1", crop_name: "사과", trade_unit: null, trade_unit_kg: 10, display_order: null });
  });
});
