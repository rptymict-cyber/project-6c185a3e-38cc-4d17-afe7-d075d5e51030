import { create } from "zustand";
import { persist } from "zustand/middleware";

export type FeedbackKind = "sentiment" | "rating" | "message";

export type FeedbackItem = {
  id: string;
  kind: FeedbackKind;
  /** 1~5 감정 등급 (매우나쁨=1 … 매우만족=5). message-only 항목은 null. */
  rating: number | null;
  /** 선택한 칩 코드/라벨 목록 */
  tags: string[];
  /** 자유입력 텍스트 */
  text: string;
  createdAt: string;
};

type State = {
  items: FeedbackItem[];
  add: (input: {
    kind?: FeedbackKind;
    rating: number | null;
    tags?: string[];
    text?: string;
  }) => void;
};

/** 예전에 최초 실행 때 넣던 예시 의견의 ID. 사용자가 보낸 기록이 아니므로 이것만 걸러낸다 */
const LEGACY_EXAMPLE_FEEDBACK_IDS = new Set(["seed-1", "seed-2"]);

export function migrateFeedback(persisted: unknown): { items: FeedbackItem[] } {
  const p = persisted as { items?: unknown } | null | undefined;
  const items = Array.isArray(p?.items) ? (p.items as FeedbackItem[]) : [];
  return { items: items.filter((i) => !LEGACY_EXAMPLE_FEEDBACK_IDS.has(i?.id)) };
}

/**
 * 의견 전송. 서버가 접수했을 때만 true.
 * - 서버 오류 응답·네트워크 예외는 false (호출부가 입력값을 유지하고 다시 시도할 수 있게).
 * - 서버 접수 뒤 이 기기 기록만 실패한 경우는 접수 성공으로 본다 (다시 보내면 중복 접수되므로).
 */
export async function sendFeedback(
  insert: () => PromiseLike<{ error: unknown }>,
  saveLocal: () => void,
): Promise<boolean> {
  try {
    const { error } = await insert();
    if (error) return false;
  } catch {
    return false;
  }
  try {
    saveLocal();
  } catch {
    // 서버 접수는 끝났다
  }
  return true;
}

export const useFeedback = create<State>()(
  persist(
    (set, get) => ({
      items: [],
      add: ({ kind = "sentiment", rating, tags = [], text = "" }) =>
        set({
          items: [
            {
              id: crypto.randomUUID(),
              kind,
              rating,
              tags,
              text,
              createdAt: new Date().toISOString(),
            },
            ...get().items,
          ],
        }),
    }),
    {
      name: "agdict:feedback",
      version: 1,
      migrate: (persisted: unknown) => migrateFeedback(persisted) as Partial<State>,
    },
  ),
);
