/** 비교할 도매시장 시트의 draft 규칙 (화면과 분리해 테스트한다) */
import type { MarketOption } from "./repository";

export const COMPARE_MARKETS_MAX = 2;

/**
 * 시트를 열 때의 draft 초기값.
 * 저장된 비교 시장이 있으면 그대로(지원 시장만), 비어 있을 때만 상단 예측 화면의 현재 지원 시장 하나.
 * 현재 시장도 지원되지 않으면 빈 배열 → 사용자가 직접 선택해야 한다.
 */
export function initialCompareDraft(saved: string[], currentMarketId: string | null, options: MarketOption[]): string[] {
  const supported = new Set(options.filter((o) => o.supported).map((o) => o.market.market_id));
  if (saved.length > 0) return saved.filter((id) => supported.has(id)).slice(0, COMPARE_MARKETS_MAX);
  return currentMarketId && supported.has(currentMarketId) ? [currentMarketId] : [];
}

/** draft 토글: 최대 2곳, 미지원 시장은 선택 불가. 결과와 함께 제한 초과 여부를 돌려준다 */
export function toggleCompareDraft(draft: string[], id: string, options: MarketOption[]): { next: string[]; limitHit: boolean } {
  if (draft.includes(id)) return { next: draft.filter((d) => d !== id), limitHit: false };
  if (!options.some((o) => o.supported && o.market.market_id === id)) return { next: draft, limitHit: false };
  if (draft.length >= COMPARE_MARKETS_MAX) return { next: draft, limitHit: true };
  return { next: [...draft, id], limitHit: false };
}

/** 적용 가능 여부: 1~2곳 */
export const canApplyCompareDraft = (draft: string[]) => draft.length >= 1 && draft.length <= COMPARE_MARKETS_MAX;
