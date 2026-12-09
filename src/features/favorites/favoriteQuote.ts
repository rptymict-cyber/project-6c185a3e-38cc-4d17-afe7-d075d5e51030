/**
 * 즐겨찾기 전용 시세 조회.
 * - 저장된 조건(FavoriteCondition)은 그대로 두고, 표시할 값만 조회 시점의 틸다 실제 거래 자료
 *   (crop_market × actual_price)에서 읽는다. 저장 당시 값·생성 예시값은 쓰지 않는다.
 * - 지금 읽는 자료는 앱에 포함된 제공 JSON(public/data/tilda-v3.json)이다. 운영 DB 연동이 아니다.
 * - 대응이 확인된 ID만 연결한다. 이름 비교·기본 시장 대체·전체 시장 집계는 하지 않는다.
 * - 틸다 자료는 품목 × 시장 단위다. 품종·법인·산지·등급이 지정된 조건은 대신 채우지 않고 "없음"으로 둔다.
 * - 최신 거래일·직전 거래일·등락은 AI 예측 "최근 시세 보기"와 같은 기준(buildRecentPrice)을 재사용한다.
 */
import { LEGACY_CROP_ID, LEGACY_MARKET_ID } from "@/features/prediction/data/migrate";
import { buildRecentPrice } from "@/features/prediction/data/recentPrice";
import type { PredictionRepository } from "@/features/prediction/data/repository";
import type { FavoriteCondition } from "./types";

/** 앱 카탈로그 품목 ID → 틸다 crop_id (품목 단위로 1:1 대조한 것만) */
export const CATALOG_ITEM_TO_TILDA_CROP: Record<string, string> = {
  "0601": LEGACY_CROP_ID["apple"]!, // 과실류 사과
  "1001": LEGACY_CROP_ID["cabbage"]!, // 배추
  "1101": LEGACY_CROP_ID["radish"]!, // 무
  "1201": LEGACY_CROP_ID["onion"]!, // 양파
  "1209": LEGACY_CROP_ID["garlic"]!, // 마늘
};

export interface FavoriteQuote {
  /** 반올림 전 원/kg */
  kgPrice: number | null;
  /** 반올림 전 선택 단위 가격 (단위 무게를 모르면 null) */
  unitPrice: number | null;
  /** 직전 거래일 대비 등락률(%). 비교값 없음·분모 0이면 null */
  changeRate: number | null;
  /** 원본 실제 거래일 */
  tradeDate: string | null;
  previousTradeDate: string | null;
  /** 거래량(t) = trade_volume_kg ÷ 1,000 */
  volumeTon: number | null;
}

export const NO_FAVORITE_QUOTE: FavoriteQuote = {
  kgPrice: null,
  unitPrice: null,
  changeRate: null,
  tradeDate: null,
  previousTradeDate: null,
  volumeTon: null,
};

/** "10kg 기준" → 10. kg 무게가 적혀 있지 않거나 0 이하면 null (1kg으로 가정하지 않음) */
export function favoriteUnitKg(unit: string | null | undefined): number | null {
  const m = unit?.match(/(\d+(?:\.\d+)?)\s*kg/i);
  if (!m?.[1]) return null;
  const kg = parseFloat(m[1]);
  return Number.isFinite(kg) && kg > 0 ? kg : null;
}

function isWholeVariety(varietyId: string | undefined): boolean {
  return varietyId == null || varietyId === "ALL" || varietyId.endsWith(":ALL");
}

export function resolveFavoriteQuote(repo: PredictionRepository, c: FavoriteCondition): FavoriteQuote {
  // 틸다에 세부 조건별 자료가 없으므로, 세부 조건이 지정된 즐겨찾기는 품목·시장 평균으로 채우지 않는다
  if (!isWholeVariety(c.varietyId)) return NO_FAVORITE_QUOTE;
  if (c.corporationId != null && c.corporationId !== "all") return NO_FAVORITE_QUOTE;
  if (c.originId != null || c.grade != null) return NO_FAVORITE_QUOTE;

  const cropId = CATALOG_ITEM_TO_TILDA_CROP[c.cropId] ?? LEGACY_CROP_ID[c.cropId];
  const marketId = LEGACY_MARKET_ID[c.marketId]; // "all"(전체 시장) 포함, 대응 없는 시장은 연결하지 않음
  if (!cropId || !marketId) return NO_FAVORITE_QUOTE;

  const view = buildRecentPrice(repo, cropId, marketId);
  if (view.status !== "ok" || !view.latest || view.latestKg == null) return NO_FAVORITE_QUOTE;

  const unitKg = favoriteUnitKg(c.unit);
  const volumeKg = view.latest.trade_volume_kg;
  return {
    kgPrice: view.latestKg,
    unitPrice: unitKg != null ? view.latestKg * unitKg : null,
    changeRate: view.pct != null && Number.isFinite(view.pct) ? view.pct : null,
    tradeDate: view.latest.trade_date,
    previousTradeDate: view.pct != null ? (view.previous?.trade_date ?? null) : null,
    volumeTon: typeof volumeKg === "number" && Number.isFinite(volumeKg) ? volumeKg / 1000 : null,
  };
}
