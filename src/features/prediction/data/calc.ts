/**
 * 단일 계산 계층. 차트·추천·범위·기간 요약·비교·홈이 모두 이 함수들만 사용한다.
 * 원본 가격은 "원/기준 거래단위"이며 화면 가격은 원/kg다.
 */
import type {
  ActualPriceRow,
  CropRow,
  DailyPrediction,
  Perspective,
  PredictionRow,
  RecommendationRow,
  TurningType,
} from "./contract";
import { addDays, dayNumber, diffDays } from "./dates";

/* ───────────── 단위 환산 ───────────── */

export function validUnitKg(crop: Pick<CropRow, "trade_unit_kg"> | null | undefined): number | null {
  const kg = crop?.trade_unit_kg;
  return typeof kg === "number" && Number.isFinite(kg) && kg > 0 ? kg : null;
}

/** 계산용 kg가격 (반올림하지 않음) */
export function pricePerKg(raw: number | null | undefined, unitKg: number | null): number | null {
  if (raw == null || !Number.isFinite(raw) || unitKg == null) return null;
  return raw / unitKg;
}

/** 총액 = round(raw × quantityKg / trade_unit_kg). 화면 kg가격을 다시 곱하지 않는다 */
export function totalAmount(
  raw: number | null | undefined,
  quantityKg: number | null | undefined,
  unitKg: number | null,
): number | null {
  if (raw == null || quantityKg == null || unitKg == null) return null;
  if (!Number.isFinite(raw) || !Number.isFinite(quantityKg)) return null;
  return Math.round((raw * quantityKg) / unitKg);
}

/** kg가격 표시: 정수면 소수 생략, 아니면 소수 1자리 */
export function formatKgPrice(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  if (Number.isInteger(v)) return v.toLocaleString("ko-KR");
  return v.toLocaleString("ko-KR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/**
 * 가격·가격 차액 표시 전용: 표시 단계에서만 정수 반올림 + 천 단위 쉼표 (2,992.7 → "2,993").
 * 계산·좌표·정렬·극값 판정에는 반올림 전 값을 쓴다. 수량·거래량은 formatKgPrice/formatKg를 그대로 쓴다.
 */
export function formatPrice(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  const r = Math.round(v);
  return (r === 0 ? 0 : r).toLocaleString("ko-KR");
}

/** 가격 차액 표시: 반올림한 값 기준 부호(+/-) + 정수 */
export function formatSignedPrice(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  const r = Math.round(v);
  if (r === 0) return "0";
  return `${r > 0 ? "+" : "-"}${Math.abs(r).toLocaleString("ko-KR")}`;
}

export function formatWon(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return `${Math.round(v).toLocaleString("ko-KR")}원`;
}

export function formatSigned(v: number | null | undefined, digits = 1): string {
  if (v == null || !Number.isFinite(v)) return "—";
  const sign = v > 0 ? "+" : v < 0 ? "-" : "";
  const abs = Math.abs(v);
  const body = Number.isInteger(abs)
    ? abs.toLocaleString("ko-KR")
    : abs.toLocaleString("ko-KR", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${sign}${body}`;
}

export function formatPct(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  const sign = v > 0 ? "+" : v < 0 ? "-" : "";
  return `${sign}${Math.abs(v).toFixed(1)}%`;
}

/** 등락률. 분모 없음/0이면 null */
export function changePct(current: number | null | undefined, prev: number | null | undefined): number | null {
  if (current == null || prev == null || prev === 0) return null;
  return ((current - prev) / prev) * 100;
}

/* ───────────── 실제 거래가 ───────────── */

export interface ActualChange {
  latest: ActualPriceRow | null;
  previous: ActualPriceRow | null;
  pct: number | null;
}

/**
 * 최근 실제가 = 같은 조합의 실제 최신 trade_date 행, 직전 = 바로 앞 행.
 * 일요일 건너뛰기 같은 추정 없이 행 순서만 사용한다.
 */
export function latestActualChange(rowsAsc: ActualPriceRow[]): ActualChange {
  const rows = rowsAsc.filter((r) => r.actual_avg_price != null);
  const latest = rows[rows.length - 1] ?? null;
  const previous = rows[rows.length - 2] ?? null;
  return { latest, previous, pct: changePct(latest?.actual_avg_price, previous?.actual_avg_price) };
}

export function actualOn(rows: ActualPriceRow[], date: string | null | undefined): ActualPriceRow | null {
  if (!date) return null;
  return rows.find((r) => r.trade_date === date && r.actual_avg_price != null) ?? null;
}

/* ───────────── 홈 대표가격 (거래량 가중평균) ───────────── */

export interface HomeMarketInput {
  marketId: string;
  rows: ActualPriceRow[];
}

export type HomeAverage =
  | {
      status: "ok";
      date: string;
      avgKg: number;
      included: number;
      total: number;
      prevDate: string | null;
      prevAvgKg: number | null;
      pct: number | null;
      /** 평균에 쓴 같은 trade_date·같은 시장 집합(onD)의 trade_volume_kg 합계 */
      volumeKg: number;
    }
  | { status: "unavailable"; date: string | null; included: 0; total: number };

const validVol = (r: ActualPriceRow | undefined) =>
  !!r && r.actual_avg_price != null && r.trade_volume_kg != null && r.trade_volume_kg > 0;

function weighted(rows: ActualPriceRow[], unitKg: number) {
  let num = 0;
  let den = 0;
  for (const r of rows) {
    const kg = pricePerKg(r.actual_avg_price, unitKg)!;
    num += kg * r.trade_volume_kg!;
    den += r.trade_volume_kg!;
  }
  return den > 0 ? num / den : null;
}

/**
 * 기준 거래일 D = 선정 시장들의 실제 행 중 가장 최근 trade_date.
 * D에 유효 가격·양수 거래량이 있는 시장만 Σ(kg가격×거래량)/Σ거래량.
 * 등락은 같은 시장 집합이 모두 유효한 직전 공통 거래일과 비교한다.
 */
export function homeWeightedAverage(unitKg: number | null, markets: HomeMarketInput[]): HomeAverage {
  const total = markets.length;
  const dates = markets.flatMap((m) => m.rows.map((r) => r.trade_date));
  const D = dates.length ? dates.reduce((a, b) => (a > b ? a : b)) : null;
  if (!D || unitKg == null) return { status: "unavailable", date: D, included: 0, total };
  const onD = markets
    .map((m) => ({ m, r: m.rows.find((r) => r.trade_date === D) }))
    .filter((x) => validVol(x.r));
  const avg = weighted(onD.map((x) => x.r!), unitKg);
  if (!onD.length || avg == null) return { status: "unavailable", date: D, included: 0, total };

  const candidate = new Set<string>();
  for (const x of onD) for (const r of x.m.rows) if (r.trade_date < D) candidate.add(r.trade_date);
  const prevDate =
    [...candidate]
      .sort()
      .reverse()
      .find((d) => onD.every((x) => validVol(x.m.rows.find((r) => r.trade_date === d)))) ?? null;
  const prevAvgKg = prevDate
    ? weighted(onD.map((x) => x.m.rows.find((r) => r.trade_date === prevDate)!), unitKg)
    : null;
  return {
    status: "ok",
    date: D,
    avgKg: avg,
    included: onD.length,
    total,
    prevDate,
    prevAvgKg,
    pct: changePct(avg, prevAvgKg),
    volumeKg: onD.reduce((s, x) => s + x.r!.trade_volume_kg!, 0),
  };
}

/* ───────────── 연속 달력 축 ───────────── */

export type AxisStatus = "actual" | "closed" | "noData" | "forecast" | "noForecast";

export interface AxisRow {
  date: string;
  /** 기준일 이후(예측 구간) 여부 */
  future: boolean;
  status: AxisStatus;
  actual: number | null;
  volumeKg: number | null;
  median: number | null;
  /** 원본 price_90 [하한, 상한] (90% 예측 범위). 없으면 null — price_50으로 대체하지 않는다 */
  p90: [number, number] | null;
  turning: TurningType | null;
  isTurning: boolean;
}

export function buildCalendarAxis(params: {
  start: string;
  end: string;
  baseDate: string;
  actuals: ActualPriceRow[];
  daily: DailyPrediction[];
  closedDates?: Set<string>;
}): AxisRow[] {
  const { start, end, baseDate, actuals, daily, closedDates } = params;
  const out: AxisRow[] = [];
  const byActual = new Map(actuals.map((r) => [r.trade_date, r]));
  const byDaily = new Map(daily.map((d) => [d.date, d]));
  const n = diffDays(start, end);
  for (let k = 0; k <= n; k++) {
    const date = addDays(start, k);
    const future = date > baseDate;
    if (!future) {
      const a = byActual.get(date);
      const hasPrice = a?.actual_avg_price != null;
      out.push({
        date,
        future,
        status: hasPrice ? "actual" : closedDates?.has(date) ? "closed" : "noData",
        actual: hasPrice ? a!.actual_avg_price : null,
        volumeKg: a ? a.trade_volume_kg : null,
        median: null,
        p90: null,
        turning: null,
        isTurning: false,
      });
    } else {
      const d = byDaily.get(date);
      const closed = !!d?.is_market_closed;
      const median = closed ? null : (d?.median ?? null);
      out.push({
        date,
        future,
        status: closed ? "closed" : median != null ? "forecast" : "noForecast",
        actual: null,
        volumeKg: null,
        median,
        p90: closed ? null : (d?.price_90 ?? null),
        turning: d?.is_turning_point ? d.turning_type : null,
        isTurning: !!d?.is_turning_point,
      });
    }
  }
  return out;
}

/** 연속 휴장 구간 [시작 index, 끝 index]. 바로 이웃한 날짜끼리만 묶고 떨어진 구간은 합치지 않는다 */
export function closedRuns(rows: Pick<AxisRow, "status">[]): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  rows.forEach((r, i) => {
    if (r.status !== "closed") return;
    const last = out[out.length - 1];
    if (last && last[1] === i - 1) last[1] = i;
    else out.push([i, i]);
  });
  return out;
}

/** 예측 묶음의 마지막 날짜 (없으면 base + horizon) */
export function predictionEndDate(p: Pick<PredictionRow, "daily_predictions" | "prediction_base_date" | "prediction_horizon">) {
  const dates = p.daily_predictions.map((d) => d.date);
  const last = dates.length ? dates.reduce((a, b) => (a > b ? a : b)) : null;
  const planned = addDays(p.prediction_base_date, p.prediction_horizon);
  return last && last > planned ? last : planned;
}

/* ───────────── 기간 요약 ───────────── */

export interface MedianSummary {
  max: { value: number; dates: string[] };
  min: { value: number; dates: string[] };
  avg: number;
  count: number;
}

/** 유효 median의 최대/산술평균/최소 (확률구간 극값과 섞지 않음, 동률 날짜 모두 보존) */
export function summarizeMedians(daily: DailyPrediction[]): MedianSummary | null {
  const vals = daily
    .filter((d) => !d.is_market_closed && d.median != null)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!vals.length) return null;
  const nums = vals.map((d) => d.median!);
  const maxV = Math.max(...nums);
  const minV = Math.min(...nums);
  return {
    max: { value: maxV, dates: vals.filter((d) => d.median === maxV).map((d) => d.date) },
    min: { value: minV, dates: vals.filter((d) => d.median === minV).map((d) => d.date) },
    avg: nums.reduce((s, v) => s + v, 0) / nums.length,
    count: nums.length,
  };
}

/**
 * 차트 최고·최저 라벨용 극값: 선택한 예측 묶음 전체(축의 미래 구간)의 유효 median에서만 계산한다.
 * 휴장·null 제외, 동률 날짜는 날짜순으로 모두 보존(라벨은 첫 날짜), 전부 같으면 same=true.
 * 현재 보이는 범위로 다시 뽑지 않는다.
 */
export function axisExtrema(rows: AxisRow[]): { max: { value: number; dates: string[] }; min: { value: number; dates: string[] }; same: boolean } | null {
  const vals = rows.filter((r) => r.future && r.status === "forecast" && r.median != null).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!vals.length) return null;
  const nums = vals.map((r) => r.median!);
  const maxV = Math.max(...nums);
  const minV = Math.min(...nums);
  return {
    max: { value: maxV, dates: vals.filter((r) => r.median === maxV).map((r) => r.date) },
    min: { value: minV, dates: vals.filter((r) => r.median === minV).map((r) => r.date) },
    same: maxV === minV,
  };
}

/* ───────────── 전환점 ───────────── */

export const TURNING_LABEL: Record<TurningType, string> = { REBOUND: "반등", ADJUSTMENT: "조정" };

export interface TurningPoint {
  date: string;
  type: TurningType | null;
}

/**
 * 흐름 변화(원본 is_turning_point=true) 전체를 날짜순으로. 차트 점과 목록이 같은 집합을 쓴다.
 * 휴장·예상가 없는 날짜는 그릴 위치가 없으므로 제외한다 (다른 날짜로 옮기거나 상위 N개를 고르지 않음).
 */
export function turningPoints(daily: DailyPrediction[]): TurningPoint[] {
  return daily
    .filter((d) => d.is_turning_point && !d.is_market_closed && d.median != null)
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((d) => ({ date: d.date, type: d.turning_type }));
}

/** 원본 turning_type 그대로의 안내 문구. 유형이 없으면 방향을 만들지 않는다 */
export function turningLabel(type: TurningType | null): string {
  return type ? `${TURNING_LABEL[type]} 예상` : "흐름 변화 예상";
}

/* ───────────── 추천 ───────────── */

export type RecommendationState =
  | { kind: "none" }
  | { kind: "noDate"; summary: string }
  | { kind: "noPrice"; date: string; summary: string; past: boolean }
  | { kind: "ok"; date: string; summary: string; median: number; past: boolean };

export function recommendationState(
  rec: RecommendationRow | null,
  prediction: PredictionRow | null,
  today: string,
): RecommendationState {
  if (!rec) return { kind: "none" };
  const summary = rec.recommendation_summary ?? "";
  if (!rec.recommended_date) return { kind: "noDate", summary };
  const date = rec.recommended_date;
  const past = date < today;
  const d = prediction?.daily_predictions.find((x) => x.date === date);
  if (!d || d.is_market_closed || d.median == null) return { kind: "noPrice", date, summary, past };
  return { kind: "ok", date, summary, median: d.median, past };
}

/* ───────────── 선택일 상태 ───────────── */

export type DayState =
  | { kind: "forecast"; median: number; p90: [number, number] | null }
  | { kind: "closed" }
  | { kind: "noForecast" }
  | { kind: "outOfRange" };

export function dayState(prediction: PredictionRow | null, date: string | null): DayState {
  if (!prediction || !date) return { kind: "outOfRange" };
  if (date <= prediction.prediction_base_date || date > predictionEndDate(prediction)) return { kind: "outOfRange" };
  const d = prediction.daily_predictions.find((x) => x.date === date);
  if (d?.is_market_closed) return { kind: "closed" };
  if (d?.median == null) return { kind: "noForecast" };
  return { kind: "forecast", median: d.median, p90: d.price_90 };
}

/* ───────────── 출하/매입 비교 ───────────── */

export interface CompareMarketInput {
  marketId: string;
  prediction: PredictionRow | null;
}

export interface DateAvailability {
  allowed: string[];
  /** 범위 안이지만 선택 불가한 날짜 → 사유 */
  blocked: Map<string, string>;
  min: string | null;
  max: string | null;
}

/** 오늘 이상 & 선택 시장 중 하나 이상에 유효 가격이 있는 날짜만 허용 (복수 시장 날짜 합집합) */
export function compareDateAvailability(markets: CompareMarketInput[], today: string): DateAvailability {
  const status = new Map<string, { valid: number; closed: number; listed: number }>();
  for (const m of markets) {
    for (const d of m.prediction?.daily_predictions ?? []) {
      if (d.date < today) continue;
      const s = status.get(d.date) ?? { valid: 0, closed: 0, listed: 0 };
      s.listed++;
      if (d.is_market_closed) s.closed++;
      else if (d.median != null) s.valid++;
      status.set(d.date, s);
    }
  }
  const allowed = [...status.entries()].filter(([, s]) => s.valid > 0).map(([d]) => d).sort();
  const min = allowed[0] ?? null;
  const max = allowed[allowed.length - 1] ?? null;
  const blocked = new Map<string, string>();
  if (min && max) {
    for (let k = 0; k <= diffDays(min, max); k++) {
      const d = addDays(min, k);
      if (allowed.includes(d)) continue;
      const s = status.get(d);
      blocked.set(
        d,
        s && s.closed > 0 && s.closed === s.listed && s.listed === markets.length
          ? "선택한 모든 시장이 휴장이에요"
          : "선택한 시장 모두 예측 가격이 없어요",
      );
    }
  }
  return { allowed, blocked, min, max };
}

/** 초기 두 날짜: 가장 이른 유효일 + 그로부터 7일 이후의 가장 이른 유효일(없으면 다음 유효일) */
export function initialCompareDates(allowed: string[]): string[] {
  const first = allowed[0];
  if (!first) return [];
  const target = addDays(first, 7);
  const second = allowed.find((d) => d >= target) ?? allowed.find((d) => d > first);
  return second ? [first, second] : [first];
}

/** 선택값 재검증: 둘 다 허용 범위이고 서로 다르면 유지, 아니면 초기값 */
export function revalidateCompareDates(current: string[] | null, allowed: string[]): string[] {
  if (current && current.length === 2 && current[0] !== current[1] && current.every((d) => allowed.includes(d))) {
    return [...current].sort();
  }
  return initialCompareDates(allowed);
}

export type CompareCellState = "ok" | "closed" | "noForecast" | "noPrediction";

export interface CompareCell {
  date: string;
  marketId: string;
  state: CompareCellState;
  median: number | null;
  total: number | null;
}

export function compareCell(
  m: CompareMarketInput,
  date: string,
  quantityKg: number | null,
  unitKg: number | null,
): CompareCell {
  if (!m.prediction) return { date, marketId: m.marketId, state: "noPrediction", median: null, total: null };
  const d = m.prediction.daily_predictions.find((x) => x.date === date);
  if (d?.is_market_closed) return { date, marketId: m.marketId, state: "closed", median: null, total: null };
  if (d?.median == null) return { date, marketId: m.marketId, state: "noForecast", median: null, total: null };
  return {
    date,
    marketId: m.marketId,
    state: "ok",
    median: d.median,
    total: totalAmount(d.median, quantityKg, unitKg),
  };
}

export interface RankedCell extends CompareCell {
  rank: number | null;
  best: boolean;
}

/** 유효 카드만 순위: 농민 판매금액 내림차순, 유통인 매입금액 오름차순. 동률은 공동 순위 */
export function rankCompare(cells: CompareCell[], perspective: Perspective) {
  const valid = cells.filter((c) => c.total != null);
  const sorted = [...valid].sort((a, b) =>
    perspective === "FARMER" ? b.total! - a.total! : a.total! - b.total!,
  );
  const rankOf = new Map<CompareCell, number>();
  sorted.forEach((c, i) => {
    const prev = sorted[i - 1];
    rankOf.set(c, prev && prev.total === c.total ? rankOf.get(prev)! : i + 1);
  });
  const enough = valid.length >= 2;
  const ranked: RankedCell[] = cells.map((c) => ({
    ...c,
    rank: enough ? (rankOf.get(c) ?? null) : null,
    best: enough && rankOf.get(c) === 1,
  }));
  const ordered = [...ranked].sort((a, b) => {
    if (a.rank == null && b.rank == null) return 0;
    if (a.rank == null) return 1;
    if (b.rank == null) return -1;
    return a.rank - b.rank;
  });
  const totals = valid.map((c) => c.total!);
  const diff = enough ? Math.max(...totals) - Math.min(...totals) : null;
  return { cells: ordered, diff, validCount: valid.length };
}

/* ───────────── 수량 ───────────── */

export const QUANTITY_DEFAULT_KG = 100;
export const QUANTITY_MAX_KG = 1_000_000;

export type QuantityCheck = { ok: true; value: number } | { ok: false; error: string };

export function validateQuantityKg(text: string): QuantityCheck {
  const t = text.trim().replaceAll(",", "");
  if (!t) return { ok: false, error: "수량을 입력해주세요" };
  if (!/^-?\d*\.?\d*$/.test(t) || t === "." || t === "-") return { ok: false, error: "숫자만 입력할 수 있어요" };
  const v = Number(t);
  if (!Number.isFinite(v)) return { ok: false, error: "숫자만 입력할 수 있어요" };
  if (v <= 0) return { ok: false, error: "0보다 큰 값을 입력해주세요" };
  if (v > QUANTITY_MAX_KG) return { ok: false, error: "1,000,000kg 이하로 입력해주세요" };
  const dec = t.split(".")[1];
  if (dec && dec.length > 1) return { ok: false, error: "소수점 첫째 자리까지 입력할 수 있어요" };
  return { ok: true, value: v };
}

export function formatKg(v: number | null | undefined): string {
  if (v == null) return "—";
  return `${formatKgPrice(v)}kg`;
}

/* ───────────── 기타 ───────────── */

export function isAfter(a: string, b: string) {
  return dayNumber(a) > dayNumber(b);
}

/** 외부 링크는 http/https만 허용 */
export function safeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** return 파라미터는 내부 허용 경로만 */
export function safeInternalReturn(ret: unknown, allowedPrefix = "/prediction"): string | null {
  if (typeof ret !== "string") return null;
  if (!ret.startsWith("/") || ret.startsWith("//") || ret.includes("://")) return null;
  return ret === allowedPrefix || ret.startsWith(`${allowedPrefix}?`) || ret.startsWith(`${allowedPrefix}/`)
    ? ret
    : null;
}

/** 원문 단위 안내 */
export function sourceUnitNotice(
  crop: Pick<CropRow, "trade_unit" | "trade_unit_kg"> | null | undefined,
  subject = "리포트",
): string {
  const kg = validUnitKg(crop ?? null);
  if (!crop?.trade_unit || kg == null) return "원문 단위 확인 필요";
  return `${subject} 가격은 ${kg}kg ${crop.trade_unit} 기준이에요`;
}
