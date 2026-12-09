/**
 * 통계(/statistics) 전용 조회·변환.
 * - 지금 읽는 자료는 앱에 포함된 제공 JSON(public/data/tilda-v3.json)의 actual_price다. 운영 DB 연동이 아니다.
 * - 연결되는 것은 "확인된 품목 × 개별 시장"의 일별 실제 거래 자료뿐이다.
 *   조회 범위는 기존 repository 기준(getActualPrices: trade_date < 마지막 COMPLETED release_date) 그대로이며,
 *   "최근 N일" 같은 새 기간 정책은 두지 않는다.
 * - 전국 집계, 월·연 집계, 전일·전주·전년·평년 비교, 기간 평균(헤드라인), 산지 비율, 시장 거래 비율,
 *   등급별 가격은 원본 자료·산식이 확정되지 않아 만들지 않는다 (빈 값으로 둔다).
 * - 예측값은 섞지 않는다. 누락된 가격·거래량은 다른 날짜 값이나 보간으로 채우지 않는다.
 */
import { CATALOG_TO_TILDA_CROP } from "@/features/favorites/favoriteQuote";
import { pricePerKg, validUnitKg } from "@/features/prediction/data/calc";
import { LEGACY_MARKET_ID } from "@/features/prediction/data/migrate";
import type { PredictionRepository } from "@/features/prediction/data/repository";

export type StatsPeriod = "day" | "month" | "year";

/** 통계 시장 선택지 ID → 틸다 market_id (대응이 확인된 개별 시장만. 전국·광주각화·대전오정은 없음) */
export const STATS_MARKET_TO_TILDA: Record<string, string> = {
  서울가락: LEGACY_MARKET_ID["seoul-garak"]!,
  대구북부: LEGACY_MARKET_ID["daegu-bugbu"]!,
  부산엄궁: LEGACY_MARKET_ID["busan-eomgung"]!,
};

/** 차트 한 점. 시장 ID 키에는 반올림 전 원/kg, volume에는 t(= trade_volume_kg ÷ 1,000). 없는 값은 키 자체가 없다. */
export type StatsTrendPoint = { date: string; label: string; volume?: number } & Record<string, number | string>;
export type StatsKpi = { label: string; base: number | null; delta: number | null; pct: number | null };
export type StatsShare = { name: string; value: number };
export type StatsGradeRow = { grade: string; price: number; share: number };

export interface StatsView {
  points: StatsTrendPoint[];
  /** 실제 표시 자료의 첫·마지막 거래일 */
  firstDate: string | null;
  lastDate: string | null;
  /** 기간 평균 기준이 확정되지 않아 항상 null */
  headlineKgPrice: number | null;
  kpis: StatsKpi[];
  originShare: StatsShare[];
  marketShare: StatsShare[];
  grades: StatsGradeRow[];
}

const KPI_LABELS: Record<StatsPeriod, [string, string, string]> = {
  day: ["전일 대비", "전주 동일 대비", "전년 동일 대비"],
  month: ["전월 대비", "전년 동월 대비", "평년 동월 대비"],
  year: ["전년 대비", "전전년 대비", "평년 대비"],
};

/** 비교일·기간 기준이 확인된 항목만 계산한다. B가 없거나 0 이하이면 비운다. */
export function compareKpi(label: string, current: number | null, basis: number | null): StatsKpi {
  if (current == null || basis == null || !(basis > 0)) return { label, base: null, delta: null, pct: null };
  const delta = current - basis;
  return { label, base: basis, delta, pct: (delta / basis) * 100 };
}

function isWholeVariety(varietyId: string | null | undefined): boolean {
  return varietyId == null || varietyId === "ALL" || varietyId.endsWith(":ALL");
}

/** 품목·품종이 틸다 품목 범위와 정확히 같을 때만 crop_id (즐겨찾기와 같은 대응표) */
export function statsTildaCropId(itemId: string | null | undefined, varietyId: string | null | undefined): string | null {
  const link = itemId ? CATALOG_TO_TILDA_CROP[itemId] : undefined;
  if (!link) return null;
  if (link.varietyId == null) return isWholeVariety(varietyId) ? link.cropId : null;
  return varietyId === link.varietyId ? link.cropId : null;
}

function emptyView(period: StatsPeriod): StatsView {
  return {
    points: [],
    firstDate: null,
    lastDate: null,
    headlineKgPrice: null,
    // 전일·전주·전년·평년의 날짜 대응과 월·연 집계 산식이 정해지지 않아 비교값(B)을 두지 않는다
    kpis: KPI_LABELS[period].map((label) => compareKpi(label, null, null)),
    originShare: [], // 산지별 자료 없음
    marketShare: [], // 분모(시장·기간·거래량 범위) 미확정
    grades: [], // 등급별 자료 없음
  };
}

export function buildStatsView(
  repo: PredictionRepository | null,
  cond: { itemId: string | null | undefined; varietyId: string | null | undefined; markets: string[]; period: StatsPeriod },
): StatsView {
  const view = emptyView(cond.period);
  if (!repo || cond.period !== "day") return view; // 월별·연도별: 확인된 집계 계약 없음

  const release = repo.getPublishedRelease();
  const crop = repo.getCrop(statsTildaCropId(cond.itemId, cond.varietyId));
  const unitKg = validUnitKg(crop);
  if (!release || !crop || unitKg == null) return view;

  // 거래량 막대는 개별 시장 하나만 선택했을 때만 그 시장의 실제 거래량. 복수 시장은 합산·대표 시장 대체를 하지 않는다.
  const showVolume = cond.markets.length === 1;
  const byDate = new Map<string, StatsTrendPoint>();
  for (const id of cond.markets) {
    const cm = repo.getCropMarket(crop.crop_id, STATS_MARKET_TO_TILDA[id]);
    if (!cm) continue;
    for (const row of repo.getActualPrices(cm.crop_market_id, release.release_date)) {
      const kg = pricePerKg(row.actual_avg_price, unitKg);
      const vol = showVolume && typeof row.trade_volume_kg === "number" && Number.isFinite(row.trade_volume_kg) ? row.trade_volume_kg / 1000 : null;
      if (kg == null && vol == null) continue;
      let p = byDate.get(row.trade_date);
      if (!p) {
        const [, m = "", d = ""] = row.trade_date.split("-");
        p = { date: row.trade_date, label: `${Number(m)}/${Number(d)}` };
        byDate.set(row.trade_date, p);
      }
      if (kg != null) p[id] = kg;
      if (vol != null) p.volume = vol;
    }
  }
  view.points = [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
  view.firstDate = view.points[0]?.date ?? null;
  view.lastDate = view.points[view.points.length - 1]?.date ?? null;
  return view;
}
