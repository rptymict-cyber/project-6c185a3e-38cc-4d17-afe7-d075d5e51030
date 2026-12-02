/**
 * '예측 준비 중' 칩 시연용 화면 fixture (원본 JSON은 수정하지 않는다).
 *
 * 사과 × 서울 강서시장 × 7일 조합을 "예측 지원 = true, 조회 가능한 예측 자료 없음" 상태로
 * 보이게 하는 저장소 래퍼다. 시연 경로(/prediction/preview/preparing)에 있는 동안에만
 * source.ts의 overlay로 끼워지고, 다른 조합·기간은 원본 저장소 결과를 그대로 돌려준다.
 *
 * '예측 준비 중'은 앱 안내 문구일 뿐, 틸다가 모델을 실행하거나 자료를 준비 중이라는
 * 실제 처리 상태를 뜻하지 않는다. 지원 여부 = false('예측 미지원')와는 별개 상태다.
 */
import type { PredictionRepository } from "../repository";

export const PREPARING_PREVIEW_FIXTURE = {
  /** 사과 */
  cropId: "01a193c3-1c80-769e-b507-f615f9356671",
  /** 서울 강서시장 */
  marketId: "01a193c3-1c80-7662-b7ea-05e57adc9df4",
  /** 사과 × 서울 강서시장 crop_market */
  cropMarketId: "01a193c3-1c80-711e-9557-f3ab843e9284",
  horizon: 7,
  isPredictionSupported: true,
} as const;

const F = PREPARING_PREVIEW_FIXTURE;

/** 원본 저장소를 감싸 fixture 조합만 "지원 + 예측 없음"으로 돌려준다 */
export function withPreparingFixture(repo: PredictionRepository): PredictionRepository {
  const supported = <T extends { crop_market_id: string; is_prediction_supported: boolean } | null>(cm: T): T =>
    cm && cm.crop_market_id === F.cropMarketId ? { ...cm, is_prediction_supported: F.isPredictionSupported } : cm;
  return {
    ...repo,
    getCropMarket: (cropId, marketId) => supported(repo.getCropMarket(cropId, marketId)),
    getCropMarketById: (id) => supported(repo.getCropMarketById(id)),
    listMarketsForCrop: (cropId) =>
      repo.listMarketsForCrop(cropId).map((o) =>
        o.cropMarket.crop_market_id === F.cropMarketId
          ? { ...o, cropMarket: supported(o.cropMarket), supported: F.isPredictionSupported }
          : o,
      ),
    getPrediction: (cropMarketId, horizon, publishedDate) =>
      cropMarketId === F.cropMarketId && horizon === F.horizon ? null : repo.getPrediction(cropMarketId, horizon, publishedDate),
  };
}
