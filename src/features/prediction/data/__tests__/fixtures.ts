/** 개발 검증 전용 합성 fixture — 서비스 데이터로 노출하지 않는다 */
import type { DailyPrediction, TildaDataset, ArticleRow } from "../contract";
import { EMPTY_DATASET } from "../contract";
import { readFileSync } from "node:fs";
import { normalizeDataset } from "../normalize";

/** SQL v3 변환 원본 */
export const V3: TildaDataset = normalizeDataset(JSON.parse(readFileSync("public/data/tilda-v3.json", "utf8")));

export const day = (date: string, median: number | null, extra: Partial<DailyPrediction> = {}): DailyPrediction => ({
  date,
  median,
  price_50: null,
  price_90: null,
  is_market_closed: false,
  is_turning_point: false,
  turning_type: null,
  ...extra,
});

export function articles(n: number): ArticleRow[] {
  return Array.from({ length: n }, (_, i) => ({
    article_id: `fx-art-${String(i).padStart(3, "0")}`,
    article_title: `보고서 ${i}`,
    article_source: "기관",
    published_date: `2026-11-${String(1 + (i % 10)).padStart(2, "0")}`,
    article_type: "WEEKLY" as const,
    article_url: null,
    article_summary: null,
    article_content: null,
    crop_ids: [],
  }));
}

/** 원본 복사본 + 검증용 추가 행 */
export function fixtureDataset(): TildaDataset {
  return JSON.parse(JSON.stringify(V3));
}

export const EMPTY = EMPTY_DATASET;

export const ID = {
  apple: "01a193c3-1c80-769e-b507-f615f9356671",
  radish: "01a193c3-1c80-7693-90dc-08e5a900f400",
  garlic: "01a193c3-1c80-744b-bdbd-fc782733a7e9",
  garak: "01a193c3-1c80-7b23-9a25-fa21646fad53",
  daegu: "01a193c3-1c80-7ab1-ae69-426e0ee2cb3a",
  busan: "01a193c3-1c80-75d4-bdb3-a09a44b8cbd9",
};

export function findPrediction(cropId: string, marketId: string, base: string, horizon: number) {
  const cm = V3.crop_market.find((c) => c.crop_id === cropId && c.market_id === marketId)!;
  return V3.prediction.find(
    (p) => p.crop_market_id === cm.crop_market_id && p.prediction_base_date === base && p.prediction_horizon === horizon,
  )!;
}
