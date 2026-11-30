import type { Horizon, UiViewpoint } from "./contract";
import { HORIZONS } from "./contract";
import { QUANTITY_DEFAULT_KG, validateQuantityKg } from "./calc";
import type { PredictionRepository } from "./repository";

export const VIEW_STATE_VERSION = 5;

export interface PredictionViewPersisted {
  viewpoint: UiViewpoint;
  cropId: string | null;
  marketId: string | null;
  quantityKg: number | null;
  horizon: Horizon;
  /** 이관 중 수량을 환산할 수 없을 때 재입력 안내 */
  quantityNotice: string | null;
  /** 이관 중 확인할 수 없는 품목/시장이 있었을 때 안내 */
  idNotice: string | null;
  compareMarketIds: string[];
  compareDates: string[] | null;
}

/**
 * 이전 앱 문자열 ID → SQL v3 원본 UUID (품목명·시장명으로 대조 확인한 것만).
 * 매핑이 없는 값(광주각화·대전오정 등)은 다른 값으로 바꾸지 않고 비운 뒤 안내한다.
 */
export const LEGACY_CROP_ID: Record<string, string> = {
  apple: "01a193c3-1c80-769e-b507-f615f9356671", // 사과
  cabbage: "01a193c3-1c80-79a0-8c35-24cc6126586c", // 배추
  radish: "01a193c3-1c80-7693-90dc-08e5a900f400", // 무
  onion: "01a193c3-1c80-716f-8296-2c3686318290", // 양파
  garlic: "01a193c3-1c80-744b-bdbd-fc782733a7e9", // 마늘
};
export const LEGACY_MARKET_ID: Record<string, string> = {
  "seoul-garak": "01a193c3-1c80-7b23-9a25-fa21646fad53", // 서울 가락시장
  "busan-eomgung": "01a193c3-1c80-75d4-bdb3-a09a44b8cbd9", // 부산 엄궁시장
  "daegu-bugbu": "01a193c3-1c80-7ab1-ae69-426e0ee2cb3a", // 대구 북부시장
};

export const DEFAULT_VIEW_STATE: PredictionViewPersisted = {
  viewpoint: "farmer",
  cropId: null,
  marketId: null,
  quantityKg: QUANTITY_DEFAULT_KG,
  horizon: 7,
  quantityNotice: null,
  idNotice: null,
  compareMarketIds: [],
  compareDates: null,
};

export const QUANTITY_REENTRY_NOTICE = "이전에 저장한 수량 단위(상자·개)는 kg로 환산할 수 없어요. 수량을 다시 입력해주세요.";
export const ID_NOTICE = "이전에 저장한 품목 또는 시장을 확인할 수 없어 선택을 비웠어요. 다시 선택해주세요.";

/** repo가 있으면 실제 존재 여부까지 확인, 없으면(저장값 이관 시점) 매핑표만 사용 */
export function resolveCropId(raw: unknown, repo?: PredictionRepository): string | null {
  if (typeof raw !== "string" || !raw) return null;
  if (repo?.getCrop(raw)) return raw;
  const mapped = LEGACY_CROP_ID[raw] ?? null;
  if (!repo) return mapped;
  return mapped && repo.getCrop(mapped) ? mapped : null;
}

export function resolveMarketId(raw: unknown, repo?: PredictionRepository): string | null {
  if (typeof raw !== "string" || !raw) return null;
  if (repo?.getMarket(raw)) return raw;
  const mapped = LEGACY_MARKET_ID[raw] ?? null;
  if (!repo) return mapped;
  return mapped && repo.getMarket(mapped) ? mapped : null;
}

/** v4 이하 저장값 → v5 (등급 제거, 10일→7일, 수량 kg 이관) */
export function migrateViewState(
  persisted: unknown,
  fromVersion: number,
): PredictionViewPersisted {
  const p = (persisted ?? {}) as Record<string, unknown>;
  if (fromVersion >= VIEW_STATE_VERSION) return { ...DEFAULT_VIEW_STATE, ...(p as Partial<PredictionViewPersisted>) };

  const viewpoint: UiViewpoint = p.selectedViewpoint === "wholesaler" ? "wholesaler" : "farmer";
  const rawDays = Number(p.selectedRangeDays);
  const horizon: Horizon = rawDays === 10 ? 7 : HORIZONS.includes(rawDays as Horizon) ? (rawDays as Horizon) : 7;

  const cropId = resolveCropId(p.selectedCropId);
  const marketId = resolveMarketId(p.marketId);
  const idNotice =
    (p.selectedCropId && !cropId) || (p.marketId && !marketId) ? ID_NOTICE : null;

  // 수량: v3 미만은 상자 단위였다
  const unit = fromVersion < 3 ? "box" : typeof p.quantityUnit === "string" ? p.quantityUnit : "kg";
  const value = Number(p.quantityBoxes);
  let quantityKg: number | null = QUANTITY_DEFAULT_KG;
  let quantityNotice: string | null = null;
  if (Number.isFinite(value) && value > 0) {
    if (unit === "kg" || unit === "ton") {
      const kg = unit === "ton" ? value * 1000 : value;
      const check = validateQuantityKg(String(Math.round(kg * 10) / 10));
      quantityKg = check.ok ? check.value : QUANTITY_DEFAULT_KG;
    } else {
      quantityKg = null;
      quantityNotice = QUANTITY_REENTRY_NOTICE;
    }
  }

  return {
    ...DEFAULT_VIEW_STATE,
    viewpoint,
    horizon,
    cropId,
    marketId,
    idNotice,
    quantityKg,
    quantityNotice,
  };
}
