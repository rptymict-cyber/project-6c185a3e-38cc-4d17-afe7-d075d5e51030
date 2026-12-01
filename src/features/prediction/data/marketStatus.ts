/**
 * 도매시장 선택 목록의 시장별 예측 상태.
 * - unsupported: 선택 품목의 crop_market.is_prediction_supported = false (선택 불가, "예측 미지원")
 * - preparing: 지원(true)이지만 공개 기준 이내 해당 기간 예측이 없음 (선택 가능, "예측 준비 중")
 * - ready: 지원 + 예측 있음
 * 시장 단위로 고정하지 않고 품목×시장 조합 값만 쓴다.
 */
import type { Horizon } from "./contract";
import type { MarketOption, PredictionRepository } from "./repository";

export type MarketPredictionStatus = "ready" | "preparing" | "unsupported";

export function marketPredictionStatus(
  option: MarketOption,
  repo: Pick<PredictionRepository, "getPrediction">,
  horizon: Horizon,
  publishedDate: string | null,
): MarketPredictionStatus {
  if (!option.cropMarket.is_prediction_supported) return "unsupported";
  return repo.getPrediction(option.cropMarket.crop_market_id, horizon, publishedDate) ? "ready" : "preparing";
}
