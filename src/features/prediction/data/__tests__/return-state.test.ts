/** 최근 시세 → AI 예측 복귀 판단 (sessionStorage를 흉내 낸 최소 환경) */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { clearReturnSnapshot, marketBackAction, markMarketEntryFromPrediction, readReturnSnapshot, saveReturnSnapshot } from "../../returnState";

const g = globalThis as unknown as { window?: unknown };
let state: { __TSR_index?: number } | null = null;

beforeEach(() => {
  const mem = new Map<string, string>();
  g.window = {
    sessionStorage: {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    },
    history: {
      get state() {
        return state;
      },
    },
  };
});
afterEach(() => {
  delete g.window;
  state = null;
});

describe("시세 화면 상단 뒤로가기", () => {
  it("AI 예측에서 들어온 바로 다음 기록이면 back (새로고침해도 같은 인덱스)", () => {
    state = { __TSR_index: 3 };
    markMarketEntryFromPrediction();
    expect(marketBackAction(4)).toBe("back");
  });
  it("직접 진입·기록 불일치·첫 기록이면 안전한 /prediction 이동", () => {
    expect(marketBackAction(4)).toBe("navigate");
    state = { __TSR_index: 3 };
    markMarketEntryFromPrediction();
    expect(marketBackAction(6)).toBe("navigate");
    expect(marketBackAction(0)).toBe("navigate");
    expect(marketBackAction(null)).toBe("navigate");
  });
  it("복귀 스냅샷: 잘못된 값은 버리고 읽은 뒤 지울 수 있다", () => {
    saveReturnSnapshot({ selectedDate: "2026-11-19", scrollY: 640, predictionId: "p1" });
    expect(readReturnSnapshot()).toEqual({ selectedDate: "2026-11-19", scrollY: 640, predictionId: "p1" });
    clearReturnSnapshot();
    expect(readReturnSnapshot()).toBeNull();
  });
});
