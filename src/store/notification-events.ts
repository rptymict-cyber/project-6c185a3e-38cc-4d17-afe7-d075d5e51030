/**
 * 알림 이벤트(피드) 스토어.
 *
 * 규칙(rules)과 이벤트(events)는 분리된 개념이다.
 * 이벤트는 발생 시점의 조건을 스냅샷으로 저장하므로,
 * 원본 규칙이 삭제되어도 이벤트는 그대로 유지된다.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type NotificationKind =
  | "target"
  | "swingUp"
  | "swingDown"
  | "volumeSurge"
  | "auctionStart"
  | "system";

export interface NotificationContext {
  categoryId: string;
  categoryLabel: string;
  itemId: string;
  itemLabel: string;
  varietyId: string;
  varietyLabel: string;
  marketId: string;
  marketLabel: string;
  corpId: string;
  corpLabel: string;
  unit: string;
}

export interface NotificationEvent {
  id: string;
  ruleId?: string;
  kind: NotificationKind;
  title: string;
  body: string;
  context?: NotificationContext;
  createdAt: string;
  read: boolean;
}

export type NotificationEventInput = Omit<
  NotificationEvent,
  "id" | "createdAt" | "read"
> &
  Partial<Pick<NotificationEvent, "id" | "createdAt" | "read">>;

function genId(): string {
  return `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

const nowIso = () => new Date().toISOString();

/**
 * 예전에 최초 실행 때 넣던 예시 알림의 ID. 실제 발생 이력이 아니므로 저장소에서 이것만 걸러낸다.
 * 알림을 실제로 만들어 주는 공급원(발송 엔진)은 아직 없다 — 그동안 목록은 빈 상태로 둔다.
 */
const LEGACY_EXAMPLE_EVENT_IDS = new Set([
  "seed_onion_swing",
  "seed_cabbage_swing",
  "seed_system_update",
]);

/** 저장된 기록에서 알려진 예시 3건만 제외한다. 그 밖의 기록·읽음 상태는 그대로 둔다 */
export function migrateNotificationEvents(persisted: unknown): { events: NotificationEvent[]; _seeded: boolean } {
  const p = persisted as { events?: unknown } | null | undefined;
  const events = Array.isArray(p?.events) ? (p.events as NotificationEvent[]) : [];
  return { events: events.filter((e) => !LEGACY_EXAMPLE_EVENT_IDS.has(e?.id)), _seeded: true };
}

/* ---------- Store ---------- */

interface State {
  events: NotificationEvent[];
  _seeded: boolean;
  getAll: () => NotificationEvent[];
  add: (input: NotificationEventInput) => NotificationEvent;
  markRead: (id: string) => void;
  markAllRead: () => void;
  remove: (id: string) => void;
  unreadCount: () => number;
}

export const useNotificationEvents = create<State>()(
  persist(
    (set, get) => ({
      events: [],
      _seeded: true,

      getAll: () =>
        [...get().events].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        ),

      add: (input) => {
        const event: NotificationEvent = {
          ...input,
          id: input.id ?? genId(),
          createdAt: input.createdAt ?? nowIso(),
          read: input.read ?? false,
        };
        set((s) => ({ events: [event, ...s.events] }));
        return event;
      },

      markRead: (id) =>
        set((s) => ({
          events: s.events.map((e) => (e.id === id ? { ...e, read: true } : e)),
        })),

      markAllRead: () =>
        set((s) => ({ events: s.events.map((e) => ({ ...e, read: true })) })),

      remove: (id) =>
        set((s) => ({ events: s.events.filter((e) => e.id !== id) })),

      unreadCount: () => get().events.filter((e) => !e.read).length,
    }),
    {
      name: "agdict:notification-events",
      version: 2,
      partialize: (s) => ({ events: s.events, _seeded: s._seeded }),
      migrate: (persisted: unknown) => migrateNotificationEvents(persisted) as Partial<State>,
    },
  ),
);
