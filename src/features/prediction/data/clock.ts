import { kstToday } from "./dates";

/**
 * AI 예측 영역의 "오늘" (한국 날짜).
 * 사용자 화면은 항상 실제 한국 날짜를 쓴다. 원본 데이터의 날짜는 옮기지 않는다.
 *
 * 자동화 테스트만 `globalThis.__AGDICT_TEST_TODAY__`("YYYY-MM-DD")로 날짜를 주입할 수 있다
 * (예: Playwright add_init_script). 일반 화면에서는 설정되지 않는다.
 */
export const TEST_SCENARIO_DATE = "2026-11-17";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function predictionToday(now: Date = new Date()): string {
  const injected = (globalThis as { __AGDICT_TEST_TODAY__?: unknown }).__AGDICT_TEST_TODAY__;
  if (typeof injected === "string" && ISO_DATE.test(injected)) return injected;
  return kstToday(now);
}
