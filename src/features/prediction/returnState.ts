/**
 * "최근 시세 보기" → 최근 시세(/prediction/recent-price, 틸다 실제 거래가격) → 상단·시스템 뒤로가기 복귀 상태.
 *
 * - AI 예측 조건(품목·시장 UUID, 관점, 기간, 수량, 비교 시장/날짜)은 usePredictionView가 이미 localStorage에 보존한다.
 * - 여기서는 저장하지 않던 차트 선택 날짜와 스크롤 위치, 시세 화면 진입 기록만 sessionStorage에 둔다 (새로고침에도 유지).
 * - 일반 시세 메뉴의 상태(useMarketFilter)와 섞지 않는다.
 */
const SNAPSHOT_KEY = "agdict:predictionReturn";
const ENTRY_KEY = "agdict:marketFromPrediction";

export interface PredictionReturnSnapshot {
  selectedDate: string | null;
  scrollY: number;
  /** 같은 예측 묶음일 때만 선택 날짜를 되살린다 */
  predictionId: string | null;
}

function store(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function saveReturnSnapshot(s: PredictionReturnSnapshot) {
  store()?.setItem(SNAPSHOT_KEY, JSON.stringify(s));
}

export function readReturnSnapshot(): PredictionReturnSnapshot | null {
  const raw = store()?.getItem(SNAPSHOT_KEY);
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<PredictionReturnSnapshot>;
    return {
      selectedDate: typeof v.selectedDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.selectedDate) ? v.selectedDate : null,
      scrollY: typeof v.scrollY === "number" && Number.isFinite(v.scrollY) && v.scrollY >= 0 ? v.scrollY : 0,
      predictionId: typeof v.predictionId === "string" ? v.predictionId : null,
    };
  } catch {
    return null;
  }
}

export function clearReturnSnapshot() {
  store()?.removeItem(SNAPSHOT_KEY);
}

/** 현재 라우터 history 인덱스 (TanStack Router가 history.state에 기록) */
export function currentHistoryIndex(): number | null {
  if (typeof window === "undefined") return null;
  const st = window.history.state as { __TSR_index?: unknown } | null;
  return typeof st?.__TSR_index === "number" ? st.__TSR_index : null;
}

/** AI 예측에서 시세로 나가기 직전: 시세 화면이 놓일 history 인덱스를 기록 */
export function markMarketEntryFromPrediction() {
  const idx = currentHistoryIndex();
  store()?.setItem(ENTRY_KEY, JSON.stringify({ index: idx == null ? null : idx + 1 }));
}

/**
 * 시세 화면 상단 뒤로가기 판단.
 * "back": 바로 앞 기록이 AI 예측인 앱 내 히스토리 (브라우저 뒤로가기와 같은 결과)
 * "navigate": 직접 진입·기록 불일치 → 안전한 내부 경로(/prediction)로 이동
 */
export function marketBackAction(currentIndex: number | null): "back" | "navigate" {
  const raw = store()?.getItem(ENTRY_KEY);
  if (!raw || currentIndex == null || currentIndex <= 0) return "navigate";
  try {
    const v = JSON.parse(raw) as { index?: unknown };
    return v.index === currentIndex ? "back" : "navigate";
  } catch {
    return "navigate";
  }
}
