/**
 * AI 예측 "최근 시세 보기" 전용 조회: 선택한 crop_id × market_id의 crop_market → actual_price 원본.
 * - 일반 시세(/market)의 생성형 데이터와 섞지 않는다. 예측값(median 등)은 쓰지 않는다.
 * - "최근" = 공개 기준(getActualPrices: trade_date < 마지막 COMPLETED release_date) 안에서 가격이 있는 가장 최근 trade_date.
 * - 원/kg 환산은 crop.trade_unit_kg + calc.ts pricePerKg, 등락은 latestActualChange(실제 행 순서) 그대로.
 */
import type { ActualPriceRow, CropRow, MarketRow } from "./contract";
import { latestActualChange, pricePerKg, validUnitKg } from "./calc";
import type { PredictionRepository } from "./repository";

export type RecentPriceView =
  | { status: "noRelease" }
  | { status: "notFound"; crop: CropRow | null; market: MarketRow | null }
  | {
      status: "noData" | "ok";
      crop: CropRow;
      market: MarketRow;
      unitKg: number | null;
      latest: ActualPriceRow | null;
      previous: ActualPriceRow | null;
      latestKg: number | null;
      previousKg: number | null;
      /** 원/kg 기준 직전 거래일 대비 차이 (분모·값 없으면 null) */
      diffKg: number | null;
      pct: number | null;
      /** 최신 거래일부터 내림차순, 원본 행 그대로 (가격 null 행 포함) */
      historyDesc: ActualPriceRow[];
    };

export function buildRecentPrice(
  repo: PredictionRepository,
  cropId: string | null | undefined,
  marketId: string | null | undefined,
): RecentPriceView {
  const release = repo.getPublishedRelease();
  if (!release) return { status: "noRelease" };
  const crop = repo.getCrop(cropId);
  const market = repo.getMarket(marketId);
  const cm = crop && market ? repo.getCropMarket(crop.crop_id, market.market_id) : null;
  if (!crop || !market || !cm) return { status: "notFound", crop, market };

  const rows = repo.getActualPrices(cm.crop_market_id, release.release_date);
  const unitKg = validUnitKg(crop);
  const { latest, previous, pct } = latestActualChange(rows);
  const latestKg = pricePerKg(latest?.actual_avg_price, unitKg);
  const previousKg = pricePerKg(previous?.actual_avg_price, unitKg);
  return {
    status: latest ? "ok" : "noData",
    crop,
    market,
    unitKg,
    latest,
    previous,
    latestKg,
    previousKg,
    diffKg: latestKg != null && previousKg != null ? latestKg - previousKg : null,
    pct,
    historyDesc: [...rows].reverse(),
  };
}
