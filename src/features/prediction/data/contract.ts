/**
 * 틸다 DB → TYMICT 서버 → UI 원본 데이터 계약.
 *
 * - 컬럼명은 원본(snake_case) 그대로 둔다. 화면에서 쓰는 값은 반드시
 *   `calc.ts` / `repository.ts`를 거쳐 계산한다.
 * - 원본 UUID·숫자·null을 보존한다. 알 수 없는 추가 JSON 키는 `normalize.ts`가 버린다.
 * - 날짜(YYYY-MM-DD)는 한국 날짜, timestamp는 Asia/Seoul로 표시한다.
 */

export type Perspective = "FARMER" | "DISTRIBUTOR";
export type Horizon = 7 | 14 | 30;
export const HORIZONS: Horizon[] = [7, 14, 30];
export type TrendDirection = "UP" | "FLAT" | "DOWN";
export type TurningType = "REBOUND" | "ADJUSTMENT";
export type ReleaseStatus = "RUNNING" | "COMPLETED" | "FAILED";
export type ArticleType = "MONTHLY" | "WEEKLY" | "OTHER";

export interface CropRow {
  crop_id: string;
  crop_name: string;
  trade_unit: string | null;
  /** 기준 거래단위 무게(kg). 없거나 0이면 kg 환산 불가 */
  trade_unit_kg: number | null;
  display_order: number;
}

export interface MarketRow {
  market_id: string;
  market_name: string;
  region_name: string | null;
  latitude: number | null;
  longitude: number | null;
  display_order: number;
}

export interface CropMarketRow {
  crop_market_id: string;
  crop_id: string;
  market_id: string;
  is_prediction_supported: boolean;
}

export interface ActualPriceRow {
  crop_market_id: string;
  trade_date: string;
  /** 원/기준 거래단위 */
  actual_avg_price: number | null;
  trade_volume_kg: number | null;
  created_at: string | null;
  updated_at: string | null;
}

export type PriceInterval = [number, number];

export interface DailyPrediction {
  date: string;
  median: number | null;
  price_50: PriceInterval | null;
  price_90: PriceInterval | null;
  is_market_closed: boolean;
  is_turning_point: boolean;
  turning_type: TurningType | null;
}

export interface PredictionRow {
  prediction_id: string;
  crop_market_id: string;
  prediction_base_date: string;
  prediction_horizon: Horizon;
  actual_price_last_date: string | null;
  daily_predictions: DailyPrediction[];
  /** 원본 필수값. 샘플에 값이 없으면 null(추세 정보 없음)로 둔다 */
  trend_direction: TrendDirection | null;
  trend_summary: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface RecommendationRow {
  prediction_id: string;
  perspective: Perspective;
  recommended_date: string | null;
  /** 원본 필수값. 샘플에 문구가 없으면 빈 문자열(요약 없음)로 둔다 */
  recommendation_summary: string;
  recommendation_content: string | null;
  recommendation_content_format: "MARKDOWN";
  created_at: string | null;
  updated_at: string | null;
}

export interface ReportRow {
  prediction_report_id: string;
  prediction_id: string;
  report_title: string;
  report_summary: string | null;
  report_content: string | null;
  report_content_format: "MARKDOWN";
  referenced_article_ids: string[];
  created_at: string | null;
  updated_at: string | null;
}

export interface MarketHolidayRow {
  market_id: string;
  holiday_date: string;
  holiday_type: string | null;
  holiday_name: string | null;
}

export interface DailyWeather {
  date: string;
  is_forecast: boolean;
  weather_description: string | null;
  sky: string | null;
  precipitation_type: string | null;
  temp_max_c: number | null;
  temp_min_c: number | null;
  precipitation_mm: number | null;
  precipitation_prob_pct: number | null;
}

export interface MarketWeatherRow {
  market_id: string;
  weather_base_date: string;
  daily_weathers: DailyWeather[];
}

export interface ArticleRow {
  article_id: string;
  article_title: string;
  article_source: string | null;
  published_date: string;
  article_type: ArticleType | null;
  article_url: string | null;
  article_summary: string | null;
  /** 이용 범위 미확인 — 이번 UI에서는 노출하지 않는다 */
  article_content: string | null;
  crop_ids: string[];
}

export interface DataReleaseRow {
  release_date: string;
  release_status: ReleaseStatus;
  completed_at: string | null;
}

export interface TildaDataset {
  crop: CropRow[];
  market: MarketRow[];
  crop_market: CropMarketRow[];
  actual_price: ActualPriceRow[];
  prediction: PredictionRow[];
  prediction_recommendation: RecommendationRow[];
  prediction_report: ReportRow[];
  market_holiday: MarketHolidayRow[];
  market_weather: MarketWeatherRow[];
  article: ArticleRow[];
  data_release: DataReleaseRow[];
}

export const EMPTY_DATASET: TildaDataset = {
  crop: [],
  market: [],
  crop_market: [],
  actual_price: [],
  prediction: [],
  prediction_recommendation: [],
  prediction_report: [],
  market_holiday: [],
  market_weather: [],
  article: [],
  data_release: [],
};

/** UI 관점 → 원본 perspective 명시 매핑 */
export type UiViewpoint = "farmer" | "wholesaler";
export const PERSPECTIVE_BY_VIEWPOINT: Record<UiViewpoint, Perspective> = {
  farmer: "FARMER",
  wholesaler: "DISTRIBUTOR",
};
