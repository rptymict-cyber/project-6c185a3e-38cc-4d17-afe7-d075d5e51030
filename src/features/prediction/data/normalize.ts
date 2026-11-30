import type { TildaDataset } from "./contract";
import { EMPTY_DATASET } from "./contract";

/**
 * 원본 JSON → 계약 형태. 계약에 없는 키는 버리고, 값(UUID·숫자·null)은 그대로 보존한다.
 * 운영 연동 시 서버 응답을 이 함수에 통과시킨다.
 */
const KEYS: { [K in keyof TildaDataset]: string[] } = {
  crop: ["crop_id", "crop_name", "trade_unit", "trade_unit_kg", "display_order"],
  market: ["market_id", "market_name", "region_name", "latitude", "longitude", "display_order"],
  crop_market: ["crop_market_id", "crop_id", "market_id", "is_prediction_supported"],
  actual_price: ["crop_market_id", "trade_date", "actual_avg_price", "trade_volume_kg", "created_at", "updated_at"],
  prediction: [
    "prediction_id",
    "crop_market_id",
    "prediction_base_date",
    "prediction_horizon",
    "actual_price_last_date",
    "daily_predictions",
    "trend_direction",
    "trend_summary",
    "created_at",
    "updated_at",
  ],
  prediction_recommendation: [
    "prediction_id",
    "perspective",
    "recommended_date",
    "recommendation_summary",
    "recommendation_content",
    "recommendation_content_format",
    "created_at",
    "updated_at",
  ],
  prediction_report: [
    "prediction_report_id",
    "prediction_id",
    "report_title",
    "report_summary",
    "report_content",
    "report_content_format",
    "referenced_article_ids",
    "created_at",
    "updated_at",
  ],
  market_holiday: ["market_id", "holiday_date", "holiday_type", "holiday_name"],
  market_weather: ["market_id", "weather_base_date", "daily_weathers"],
  article: [
    "article_id",
    "article_title",
    "article_source",
    "published_date",
    "article_type",
    "article_url",
    "article_summary",
    "article_content",
    "crop_ids",
  ],
  data_release: ["release_date", "release_status", "completed_at"],
};

const DAILY_KEYS = ["date", "median", "price_50", "price_90", "is_market_closed", "is_turning_point", "turning_type"];
const WEATHER_KEYS = [
  "date",
  "is_forecast",
  "weather_description",
  "sky",
  "precipitation_type",
  "temp_max_c",
  "temp_min_c",
  "precipitation_mm",
  "precipitation_prob_pct",
];

function pick(obj: unknown, keys: string[]): Record<string, unknown> {
  const src = (obj ?? {}) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of keys) out[k] = k in src ? src[k] : null;
  return out;
}

export function normalizeDataset(raw: unknown): TildaDataset {
  const src = (raw ?? {}) as Record<string, unknown>;
  const out = { ...EMPTY_DATASET } as Record<string, unknown[]>;
  for (const table of Object.keys(KEYS) as (keyof TildaDataset)[]) {
    const rows = Array.isArray(src[table]) ? (src[table] as unknown[]) : [];
    out[table] = rows.map((r) => {
      const row = pick(r, KEYS[table]);
      if (table === "prediction") {
        row.daily_predictions = (Array.isArray(row.daily_predictions) ? row.daily_predictions : []).map((d) => {
          const x = pick(d, DAILY_KEYS);
          x.is_market_closed = x.is_market_closed === true;
          x.is_turning_point = x.is_turning_point === true;
          return x;
        });
      }
      if (table === "market_weather") {
        row.daily_weathers = (Array.isArray(row.daily_weathers) ? row.daily_weathers : []).map((d) =>
          pick(d, WEATHER_KEYS),
        );
      }
      if (table === "prediction_report") row.referenced_article_ids = Array.isArray(row.referenced_article_ids) ? row.referenced_article_ids : [];
      if (table === "article") row.crop_ids = Array.isArray(row.crop_ids) ? row.crop_ids : [];
      return row;
    });
  }
  return out as unknown as TildaDataset;
}
