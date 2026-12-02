import { describe, expect, it } from "vitest";
import {
  getConnectedWeather,
  MOCK_WEATHER,
  WEATHER_EXAMPLE_MODE,
  WEATHER_SOURCE_CONNECTED,
} from "@/lib/mock/weather";
import {
  getLiveTrades,
  LIVE_TRADES_EXAMPLE_MODE,
  LIVE_TRADES_SOURCE_CONNECTED,
} from "@/lib/services/live-prices";

const OFF = { connected: false, example: false };

describe("홈 날씨·실시간 시세 예시 표시 모드", () => {
  it("실제 연결 플래그는 false로 남기고 예시 모드만 켠다", () => {
    expect(WEATHER_SOURCE_CONNECTED).toBe(false);
    expect(LIVE_TRADES_SOURCE_CONNECTED).toBe(false);
    expect(WEATHER_EXAMPLE_MODE).toBe(true);
    expect(LIVE_TRADES_EXAMPLE_MODE).toBe(true);
  });

  it("예시 모드에서는 기존 날씨 예시를 그대로 돌려준다", () => {
    expect(getConnectedWeather(null, true)).toBe(MOCK_WEATHER);
    expect(getConnectedWeather(null, null)?.region).toBe("서울");
  });

  it("예시 모드를 끄고 실제 응답도 없으면 날씨는 빈 상태", () => {
    expect(getConnectedWeather(null, true, OFF)).toBeNull();
    expect(getConnectedWeather("seoul", null, OFF)).toBeNull();
  });

  it("예시 모드에서는 기존 거래 예시를 최신순 50개 단위로 돌려준다", () => {
    const first = getLiveTrades({ limit: 50 });
    expect(first.total).toBe(80); // 20품목 × 4건
    expect(first.rows).toHaveLength(50);
    const times = first.rows.map((r) => r.tradedAt);
    expect([...times].sort().reverse()).toEqual(times);
    expect(getLiveTrades({ limit: 50, offset: 50 }).rows).toHaveLength(30);
  });

  it("예시 모드를 끄고 실제 응답도 없으면 거래는 빈 목록", () => {
    expect(getLiveTrades({ limit: 50, mode: OFF })).toEqual({ rows: [], total: 0 });
  });
});
