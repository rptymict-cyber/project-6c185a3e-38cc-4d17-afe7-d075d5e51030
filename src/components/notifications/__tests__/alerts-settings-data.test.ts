import { describe, expect, it, vi } from "vitest";
import { createRepository } from "@/features/prediction/data/repository";
import { V3 } from "@/features/prediction/data/__tests__/fixtures";
import { alertRuleUnitPrice, formatWonInt } from "@/components/notifications/ruleQuote";
import { migrateNotificationEvents } from "@/store/notification-events";
import { migrateFeedback, sendFeedback } from "@/store/feedback";

const repo = createRepository(V3);
const published = repo.getPublishedRelease()!.release_date;

function rawLatest(cropName: string, marketName: string) {
  const crop = V3.crop.find((c) => c.crop_name === cropName)!;
  const market = V3.market.find((m) => m.market_name === marketName)!;
  const cm = V3.crop_market.find((c) => c.crop_id === crop.crop_id && c.market_id === market.market_id)!;
  const rows = V3.actual_price
    .filter((r) => r.crop_market_id === cm.crop_market_id && r.trade_date < published && r.actual_avg_price != null)
    .sort((a, b) => (a.trade_date < b.trade_date ? -1 : 1));
  return { crop, last: rows[rows.length - 1]! };
}

const base = { itemId: "0601", varietyId: "0601:ALL", marketId: "seoul-garak", corpId: "all", unit: "10kg 기준" };
const garlic = { ...base, itemId: "1209", unit: "1kg 기준" };

describe("알림 현재가", () => {
  it("사과 × 가락 10kg: 원본 가격 ÷ 거래 단위 무게 × 10", () => {
    const { crop, last } = rawLatest("사과", "서울 가락시장");
    const expected = (last.actual_avg_price! / crop.trade_unit_kg!) * 10;
    expect(alertRuleUnitPrice(repo, base)).toBeCloseTo(expected, 6);
    expect(formatWonInt(expected)).toBe(`${Math.round(expected).toLocaleString("ko-KR")}원`);
  });

  it("마늘은 깐마늘(120906)만 연결하고 전체·다른 품종은 없음", () => {
    expect(alertRuleUnitPrice(repo, { ...garlic, varietyId: "120906" })).not.toBeNull();
    expect(alertRuleUnitPrice(repo, { ...garlic, varietyId: "1209:ALL" })).toBeNull();
    expect(alertRuleUnitPrice(repo, { ...garlic, varietyId: "120901" })).toBeNull();
    expect(alertRuleUnitPrice(repo, { ...garlic, varietyId: "120941" })).toBeNull();
  });

  it("품종·법인 지정, 전체 시장, 미대응 ID, 무게 없는 단위는 대체값 없이 없음", () => {
    expect(alertRuleUnitPrice(repo, { ...base, varietyId: "060103" })).toBeNull();
    expect(alertRuleUnitPrice(repo, { ...base, corpId: "seoul-cheongkwa" })).toBeNull();
    expect(alertRuleUnitPrice(repo, { ...base, marketId: "all" })).toBeNull();
    expect(alertRuleUnitPrice(repo, { ...base, marketId: "unknown-market" })).toBeNull();
    expect(alertRuleUnitPrice(repo, { ...base, itemId: "9999" })).toBeNull();
    // 품종 ID를 품목 ID 자리에 넣으면 연결되지 않는다
    expect(alertRuleUnitPrice(repo, { ...base, itemId: "0601:ALL" })).toBeNull();
    expect(alertRuleUnitPrice(repo, { ...base, unit: "1포기 기준" })).toBeNull();
    expect(alertRuleUnitPrice(repo, { ...base, unit: "0kg 기준" })).toBeNull();
    expect(formatWonInt(null)).toBe("—");
  });
});

describe("예시 기록 제외", () => {
  it("알림: 알려진 예시 3건만 빼고 나머지와 읽음 상태 유지", () => {
    const kept = { id: "evt_real", kind: "target", title: "t", body: "b", createdAt: "2026-12-01T00:00:00Z", read: true };
    const unknown = { id: "old_1", kind: "system", title: "t", body: "b", createdAt: "2026-11-01T00:00:00Z", read: false };
    const out = migrateNotificationEvents({
      events: [{ id: "seed_onion_swing" }, kept, { id: "seed_cabbage_swing" }, unknown, { id: "seed_system_update" }],
      _seeded: true,
    });
    expect(out.events).toEqual([kept, unknown]);
    expect(migrateNotificationEvents(undefined).events).toEqual([]);
    expect(migrateNotificationEvents({}).events).toEqual([]);
  });

  it("의견: seed-1·seed-2만 빼고 나머지 유지", () => {
    const mine = { id: "abc", kind: "sentiment", rating: 2, tags: [], text: "x", createdAt: "2026-12-01T00:00:00Z" };
    expect(migrateFeedback({ items: [{ id: "seed-1" }, mine, { id: "seed-2" }] }).items).toEqual([mine]);
    expect(migrateFeedback(undefined).items).toEqual([]);
  });
});

describe("의견 전송", () => {
  it("서버 접수 성공 뒤에만 기기 기록", async () => {
    const save = vi.fn();
    expect(await sendFeedback(async () => ({ error: null }), save)).toBe(true);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("서버 오류 응답·네트워크 예외는 실패이며 기기 기록 없음", async () => {
    const save = vi.fn();
    expect(await sendFeedback(async () => ({ error: { message: "x" } }), save)).toBe(false);
    expect(await sendFeedback(() => Promise.reject(new Error("offline")), save)).toBe(false);
    expect(save).not.toHaveBeenCalled();
  });

  it("서버 접수 뒤 기기 기록만 실패하면 접수 성공으로 본다", async () => {
    const insert = vi.fn(async () => ({ error: null }));
    const ok = await sendFeedback(insert, () => {
      throw new Error("quota");
    });
    expect(ok).toBe(true);
    expect(insert).toHaveBeenCalledTimes(1);
  });
});
