import { kstToday } from "./dates";

/**
 * 데이터 모드.
 * - "sample": 프로젝트에 운영 원본이 없어 사양서에 명시된 샘플값만 담은 저장소를 쓴다.
 *   샘플 날짜를 실제 현재 날짜로 밀지 않도록 "오늘"을 시나리오 날짜로 고정한다.
 * - "live": TYMICT 서버 연동 후 사용. 실제 한국 날짜를 쓴다.
 */
export type DataMode = "sample" | "live";
export const DATA_MODE: DataMode = "sample";

export const SAMPLE_SCENARIO_DATE = "2026-11-17";
export const SAMPLE_MODE_LABEL = `목데이터 · ${SAMPLE_SCENARIO_DATE} 기준 시나리오`;

/** AI 예측 영역의 "오늘" (한국 날짜) */
export function predictionToday(mode: DataMode = DATA_MODE): string {
  return mode === "sample" ? SAMPLE_SCENARIO_DATE : kstToday();
}
