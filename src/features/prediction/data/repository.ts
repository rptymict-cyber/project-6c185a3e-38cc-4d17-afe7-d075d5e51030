/**
 * 공통 조회 계층. 화면은 이 인터페이스만 호출한다.
 * 지금은 로컬 샘플 저장소를 감싸지만, TYMICT 서버 연동 시 같은 인터페이스로 교체한다.
 * (사용자 조건 변경으로 AI를 재실행하지 않고 저장된 결과만 조회)
 */
import type {
  ArticleRow,
  CropMarketRow,
  CropRow,
  DataReleaseRow,
  Horizon,
  MarketRow,
  Perspective,
  PredictionRow,
  ReportRow,
  TildaDataset,
  DailyWeather,
  MarketWeatherRow,
} from "./contract";

export interface MarketOption {
  market: MarketRow;
  cropMarket: CropMarketRow;
  supported: boolean;
}

export interface ReportLookup {
  report: ReportRow;
  owner: PredictionRow;
  /** 현재 prediction 소유가 아닌 이전 기준 리포트 */
  isPrevious: boolean;
}

export interface WeatherLookup {
  base: MarketWeatherRow;
  day: DailyWeather;
}

export interface Page<T> {
  items: T[];
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
}

export function createRepository(ds: TildaDataset) {
  const byOrder = <T extends { display_order: number }>(a: T, b: T) => a.display_order - b.display_order;
  const articlesSorted = [...ds.article].sort((a, b) =>
    a.published_date === b.published_date
      ? a.article_id < b.article_id
        ? -1
        : a.article_id > b.article_id
          ? 1
          : 0
      : a.published_date < b.published_date
        ? 1
        : -1,
  );

  const repo = {
    listCrops(): CropRow[] {
      return [...ds.crop].sort(byOrder);
    },
    getCrop(cropId: string | null | undefined): CropRow | null {
      return ds.crop.find((c) => c.crop_id === cropId) ?? null;
    },
    getMarket(marketId: string | null | undefined): MarketRow | null {
      return ds.market.find((m) => m.market_id === marketId) ?? null;
    },
    /** 선택 품목의 crop_market 시장 목록 (market.display_order 정렬) */
    listMarketsForCrop(cropId: string | null | undefined): MarketOption[] {
      if (!cropId) return [];
      return ds.crop_market
        .filter((cm) => cm.crop_id === cropId)
        .map((cm) => ({ cm, m: repo.getMarket(cm.market_id) }))
        .filter((x): x is { cm: CropMarketRow; m: MarketRow } => !!x.m)
        .sort((a, b) => a.m.display_order - b.m.display_order)
        .map((x) => ({ market: x.m, cropMarket: x.cm, supported: x.cm.is_prediction_supported }));
    },
    getCropMarket(cropId: string | null | undefined, marketId: string | null | undefined): CropMarketRow | null {
      return ds.crop_market.find((cm) => cm.crop_id === cropId && cm.market_id === marketId) ?? null;
    },
    getCropMarketById(id: string): CropMarketRow | null {
      return ds.crop_market.find((cm) => cm.crop_market_id === id) ?? null;
    },
    /** 마지막 COMPLETED 공개 기준 */
    getPublishedRelease(): DataReleaseRow | null {
      const done = ds.data_release.filter((r) => r.release_status === "COMPLETED");
      return done.sort((a, b) => (a.release_date < b.release_date ? 1 : -1))[0] ?? null;
    },
    /** 가장 최근 release 행 (처리 상태 안내용) */
    getLatestRelease(): DataReleaseRow | null {
      return [...ds.data_release].sort((a, b) => (a.release_date < b.release_date ? 1 : -1))[0] ?? null;
    },
    /** 공개 기준일 이내의 해당 조합·기간 최신 예측 */
    getPrediction(cropMarketId: string | null | undefined, horizon: Horizon, publishedDate: string | null): PredictionRow | null {
      if (!cropMarketId || !publishedDate) return null;
      return (
        ds.prediction
          .filter(
            (p) =>
              p.crop_market_id === cropMarketId &&
              p.prediction_horizon === horizon &&
              p.prediction_base_date <= publishedDate,
          )
          .sort((a, b) => (a.prediction_base_date < b.prediction_base_date ? 1 : -1))[0] ?? null
      );
    },
    getPredictionById(id: string): PredictionRow | null {
      return ds.prediction.find((p) => p.prediction_id === id) ?? null;
    },
    /** 실제가: trade_date < 공개 기준일, 날짜 오름차순 */
    getActualPrices(cropMarketId: string | null | undefined, publishedDate: string | null) {
      if (!cropMarketId || !publishedDate) return [];
      return ds.actual_price
        .filter((r) => r.crop_market_id === cropMarketId && r.trade_date < publishedDate)
        .sort((a, b) => (a.trade_date < b.trade_date ? -1 : 1));
    },
    getRecommendation(predictionId: string | null | undefined, perspective: Perspective) {
      if (!predictionId) return null;
      return (
        ds.prediction_recommendation.find((r) => r.prediction_id === predictionId && r.perspective === perspective) ??
        null
      );
    },
    /**
     * 현재 prediction의 리포트 우선. 없으면 같은 crop_market·horizon의 이전 prediction에
     * 연결된 가장 최근 리포트를 "이전 기준 리포트"로 반환. 다른 조합은 쓰지 않는다.
     */
    getReportFor(prediction: PredictionRow | null): ReportLookup | null {
      if (!prediction) return null;
      const latestOf = (pid: string) =>
        ds.prediction_report
          .filter((r) => r.prediction_id === pid)
          .sort((a, b) => ((a.updated_at ?? a.created_at ?? "") < (b.updated_at ?? b.created_at ?? "") ? 1 : -1))[0];
      const own = latestOf(prediction.prediction_id);
      if (own) return { report: own, owner: prediction, isPrevious: false };
      const older = ds.prediction
        .filter(
          (p) =>
            p.crop_market_id === prediction.crop_market_id &&
            p.prediction_horizon === prediction.prediction_horizon &&
            p.prediction_base_date < prediction.prediction_base_date,
        )
        .sort((a, b) => (a.prediction_base_date < b.prediction_base_date ? 1 : -1));
      for (const p of older) {
        const r = latestOf(p.prediction_id);
        if (r) return { report: r, owner: p, isPrevious: true };
      }
      return null;
    },
    getReportById(reportId: string) {
      const report = ds.prediction_report.find((r) => r.prediction_report_id === reportId);
      if (!report) return null;
      const owner = repo.getPredictionById(report.prediction_id);
      const cm = owner ? repo.getCropMarketById(owner.crop_market_id) : null;
      return {
        report,
        owner,
        crop: cm ? repo.getCrop(cm.crop_id) : null,
        market: cm ? repo.getMarket(cm.market_id) : null,
      };
    },
    isHoliday(marketId: string | null | undefined, date: string) {
      return ds.market_holiday.find((h) => h.market_id === marketId && h.holiday_date === date) ?? null;
    },
    holidayDates(marketId: string | null | undefined): Set<string> {
      return new Set(ds.market_holiday.filter((h) => h.market_id === marketId).map((h) => h.holiday_date));
    },
    /** 선택 날짜가 포함된 market_weather 중 공개 기준 이내 가장 최근 weather_base_date */
    getWeather(marketId: string | null | undefined, date: string | null, publishedDate: string | null): WeatherLookup | null {
      if (!marketId || !date || !publishedDate) return null;
      const cands = ds.market_weather
        .filter((w) => w.market_id === marketId && w.weather_base_date <= publishedDate)
        .sort((a, b) => (a.weather_base_date < b.weather_base_date ? 1 : -1));
      for (const base of cands) {
        const day = base.daily_weathers.find((d) => d.date === date);
        if (day) return { base, day };
      }
      return null;
    },
    /** 공공 보고서 목록: published_date 내림차순 · 동일 날짜 article_id 안정 정렬 */
    listArticles({ limit, offset }: { limit: number; offset: number }): Page<ArticleRow> {
      const items = articlesSorted.slice(offset, offset + limit);
      return { items, total: articlesSorted.length, offset, limit, hasMore: offset + items.length < articlesSorted.length };
    },
    getArticle(id: string): ArticleRow | null {
      return ds.article.find((a) => a.article_id === id) ?? null;
    },
    resolveArticles(ids: string[]) {
      const found = ids.map((id) => repo.getArticle(id)).filter((a): a is ArticleRow => !!a);
      return { found, missing: ids.length - found.length };
    },
    /**
     * 참고자료 ID 목록을 원본 순서대로 limit/offset 단위로 해소한다.
     * 해소되지 않은 ID는 article=null로 남기고, missingTotal은 전체 기준 개수다.
     */
    pageReferencedArticles(ids: string[], { limit, offset }: { limit: number; offset: number }) {
      const slice = ids.slice(offset, offset + limit);
      const items = slice.map((id) => ({ id, article: repo.getArticle(id) }));
      const missingTotal = ids.reduce((n, id) => (repo.getArticle(id) ? n : n + 1), 0);
      return { items, total: ids.length, offset, limit, hasMore: offset + slice.length < ids.length, missingTotal };
    },
  };
  return repo;
}

export type PredictionRepository = ReturnType<typeof createRepository>;

