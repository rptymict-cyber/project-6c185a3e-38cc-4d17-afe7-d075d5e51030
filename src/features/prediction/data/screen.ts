/**
 * /prediction 화면 뷰모델. 순수 함수라서 테스트에서 저장소·시계를 바꿔 끼울 수 있다.
 */
import type {
  ActualPriceRow,
  CropRow,
  DataReleaseRow,
  Horizon,
  MarketRow,
  PredictionRow,
  RecommendationRow,
  UiViewpoint,
} from "./contract";
import { PERSPECTIVE_BY_VIEWPOINT } from "./contract";
import {
  actualOn,
  buildCalendarAxis,
  compareCell,
  compareDateAvailability,
  dayState,
  latestActualChange,
  predictionEndDate,
  rankCompare,
  recommendationState,
  revalidateCompareDates,
  summarizeMedians,
  turningPoints,
  validUnitKg,
  type ActualChange,
  type AxisRow,
  type DateAvailability,
  type DayState,
  type MedianSummary,
  type RankedCell,
  type RecommendationState,
  type TurningPoint,
} from "./calc";
import { addDays } from "./dates";
import type { MarketOption, PredictionRepository, ReportLookup } from "./repository";
import { marketPredictionStatus, type MarketPredictionStatus } from "./marketStatus";

export const PAST_WINDOW_DAYS = 90;

export type ComboState =
  | "noRelease"
  | "noCrop"
  | "noSupportedMarkets"
  | "noMarket"
  | "unsupported"
  | "preparing"
  | "ready";

export interface CompareMarketView {
  market: MarketRow;
  prediction: PredictionRow | null;
  latest: ActualPriceRow | null;
}

export interface CompareView {
  markets: CompareMarketView[];
  availability: DateAvailability;
  dates: string[];
  ranked: { cells: RankedCell[]; diff: number | null; validCount: number };
  baseDatesDiffer: boolean;
}

export interface PredictionScreen {
  today: string;
  release: DataReleaseRow | null;
  latestRelease: DataReleaseRow | null;
  releaseStale: boolean;
  newerRunning: boolean;
  crop: CropRow | null;
  unitKg: number | null;
  market: MarketRow | null;
  marketOptions: MarketOption[];
  /** market_id → 선택 품목·기간 기준 예측 상태 (도매시장 선택 목록용) */
  marketStatuses: Record<string, MarketPredictionStatus>;
  comboState: ComboState;
  prediction: PredictionRow | null;
  predictionIsPrevious: boolean;
  predictionEnded: boolean;
  actuals: ActualPriceRow[];
  latestChange: ActualChange;
  reflected: ActualPriceRow | null;
  recommendation: RecommendationRow | null;
  recState: RecommendationState;
  selectedDate: string | null;
  selectedDay: DayState;
  axis: AxisRow[];
  summary: MedianSummary | null;
  remaining: MedianSummary | null;
  turning: TurningPoint[];
  report: ReportLookup | null;
  compare: CompareView | null;
}

export function buildPredictionScreen(
  input: {
    viewpoint: UiViewpoint;
    cropId: string | null;
    marketId: string | null;
    horizon: Horizon;
    quantityKg: number | null;
    selectedDate: string | null;
    compareMarketIds: string[];
    compareDates: string[] | null;
  },
  repo: PredictionRepository,
  today: string,
): PredictionScreen {
  const release = repo.getPublishedRelease();
  const latestRelease = repo.getLatestRelease();
  const published = release?.release_date ?? null;
  const crop = repo.getCrop(input.cropId);
  const unitKg = validUnitKg(crop);
  const marketOptions = repo.listMarketsForCrop(crop?.crop_id);
  const market = repo.getMarket(input.marketId);
  const cm = crop && market ? repo.getCropMarket(crop.crop_id, market.market_id) : null;

  let comboState: ComboState = "ready";
  if (!release) comboState = "noRelease";
  else if (!crop) comboState = "noCrop";
  else if (!marketOptions.some((o) => o.supported)) comboState = "noSupportedMarkets";
  else if (!market || !cm) comboState = "noMarket";
  else if (!cm.is_prediction_supported) comboState = "unsupported";

  const prediction = comboState === "ready" ? repo.getPrediction(cm!.crop_market_id, input.horizon, published) : null;
  if (comboState === "ready" && !prediction) comboState = "preparing";

  const actuals = cm ? repo.getActualPrices(cm.crop_market_id, published) : [];
  const latestChange = latestActualChange(actuals);
  const reflected = actualOn(actuals, prediction?.actual_price_last_date);
  const perspective = PERSPECTIVE_BY_VIEWPOINT[input.viewpoint];
  const recommendation = repo.getRecommendation(prediction?.prediction_id, perspective);
  const recState = recommendationState(recommendation, prediction, today);

  const end = prediction ? predictionEndDate(prediction) : null;
  const inRange = (d: string | null) => !!(prediction && d && d > prediction.prediction_base_date && d <= end!);
  const firstForecast = prediction?.daily_predictions
    .filter((d) => !d.is_market_closed && d.median != null)
    .map((d) => d.date)
    .sort()[0];
  const recDate = recState.kind === "ok" || recState.kind === "noPrice" ? recState.date : null;
  const selectedDate = inRange(input.selectedDate)
    ? input.selectedDate
    : inRange(recDate)
      ? recDate
      : (firstForecast ?? null);

  const axis = prediction
    ? buildCalendarAxis({
        start: addDays(prediction.prediction_base_date, -PAST_WINDOW_DAYS),
        end: end!,
        baseDate: prediction.prediction_base_date,
        actuals,
        daily: prediction.daily_predictions,
        closedDates: repo.holidayDates(market?.market_id),
      })
    : [];

  const daily = prediction?.daily_predictions ?? [];
  const remainingDaily = daily.filter((d) => d.date >= today);

  // ── 비교 (상단 기간과 별개: 각 시장의 30일 예측)
  let compare: CompareView | null = null;
  if (comboState === "ready" || comboState === "preparing") {
    const supportedIds = new Set(marketOptions.filter((o) => o.supported).map((o) => o.market.market_id));
    const ids = (input.compareMarketIds.length ? input.compareMarketIds : [market!.market_id])
      .filter((id) => supportedIds.has(id))
      .slice(0, 2);
    const markets: CompareMarketView[] = ids.map((id) => {
      const m = repo.getMarket(id)!;
      const c = repo.getCropMarket(crop!.crop_id, id)!;
      return {
        market: m,
        prediction: repo.getPrediction(c.crop_market_id, 30, published),
        latest: latestActualChange(repo.getActualPrices(c.crop_market_id, published)).latest,
      };
    });
    const inputs = markets.map((m) => ({ marketId: m.market.market_id, prediction: m.prediction }));
    const availability = compareDateAvailability(inputs, today);
    const dates = revalidateCompareDates(input.compareDates, availability.allowed);
    const cells = dates.flatMap((d) => inputs.map((m) => compareCell(m, d, input.quantityKg, unitKg)));
    const bases = new Set(markets.map((m) => m.prediction?.prediction_base_date).filter(Boolean));
    compare = {
      markets,
      availability,
      dates,
      ranked: rankCompare(cells, perspective),
      baseDatesDiffer: bases.size > 1,
    };
  }

  return {
    today,
    release,
    latestRelease,
    releaseStale: !!published && published < today,
    newerRunning:
      !!latestRelease &&
      latestRelease.release_status === "RUNNING" &&
      (!published || latestRelease.release_date > published),
    crop,
    unitKg,
    market,
    marketOptions,
    marketStatuses: Object.fromEntries(
      marketOptions.map((o) => [o.market.market_id, marketPredictionStatus(o, repo, input.horizon, published)]),
    ),
    comboState,
    prediction,
    predictionIsPrevious: !!(prediction && published && prediction.prediction_base_date < published),
    predictionEnded: !!(end && end < today),
    actuals,
    latestChange,
    reflected,
    recommendation,
    recState,
    selectedDate,
    selectedDay: dayState(prediction, selectedDate),
    axis,
    summary: summarizeMedians(daily),
    remaining: remainingDaily.length && remainingDaily.length < daily.length ? summarizeMedians(remainingDaily) : null,
    turning: turningPoints(daily),
    report: repo.getReportFor(prediction),
    compare,
  };
}
