/**
 * 알림 규칙 화면의 "현재가" 조회.
 * - 즐겨찾기와 같은 조회(resolveFavoriteQuote)를 재사용한다: 확인된 품목·시장 ID 대응만 연결하고,
 *   품종·법인 지정 조건, 전체 시장, 대응 없는 ID는 다른 가격으로 채우지 않는다.
 * - 지금 읽는 자료는 앱에 포함된 제공 JSON이다. 운영 DB 연동이 아니며, 알림 발송과도 무관하다.
 */
import { resolveFavoriteQuote } from "@/features/favorites/favoriteQuote";
import type { PredictionRepository } from "@/features/prediction/data/repository";

export interface AlertRuleCondition {
  itemId: string;
  varietyId: string;
  marketId: string;
  corpId: string;
  unit: string;
}

/** 반올림 전 선택 단위 가격. 자료·대응·단위 무게가 없으면 null */
export function alertRuleUnitPrice(repo: PredictionRepository, c: AlertRuleCondition): number | null {
  if (!c.itemId || !c.marketId) return null;
  const quote = resolveFavoriteQuote(repo, {
    cropId: c.itemId,
    marketId: c.marketId,
    unit: c.unit,
    ...(c.varietyId ? { varietyId: c.varietyId } : {}),
    ...(c.corpId ? { corporationId: c.corpId } : {}),
  });
  const price = quote.unitPrice;
  return price != null && Number.isFinite(price) && price > 0 ? price : null;
}

/** 표시만 정수 반올림. 값이 없으면 '—' */
export function formatWonInt(price: number | null): string {
  return price == null ? "—" : `${Math.round(price).toLocaleString("ko-KR")}원`;
}
