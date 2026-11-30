/**
 * 날짜 전용 헬퍼. "YYYY-MM-DD"는 한국 날짜 그대로 다루고(UTC 변환 금지),
 * timestamp는 Asia/Seoul 기준으로만 표시한다.
 */

const DOW = ["일", "월", "화", "수", "목", "금", "토"];

function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return [y ?? 1970, m ?? 1, d ?? 1];
}

/** 날짜 문자열을 UTC 자정 기준 정수 일수로 변환 (시간대 영향 없음) */
export function dayNumber(iso: string): number {
  const [y, m, d] = parts(iso);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

export function fromDayNumber(n: number): string {
  const dt = new Date(n * 86400000);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(iso: string, n: number): string {
  return fromDayNumber(dayNumber(iso) + n);
}

export function diffDays(a: string, b: string): number {
  return dayNumber(b) - dayNumber(a);
}

export function dowOf(iso: string): string {
  const [y, m, d] = parts(iso);
  return DOW[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? "";
}

/** 11/15 */
export function md(iso: string): string {
  const [, m, d] = parts(iso);
  return `${m}/${d}`;
}

/** 11/15(일) */
export function mdDow(iso: string): string {
  return `${md(iso)}(${dowOf(iso)})`;
}

/** 11월 15일 */
export function korMonthDay(iso: string): string {
  const [, m, d] = parts(iso);
  return `${m}월 ${d}일`;
}

/** 2026.11.15 */
export function dotDate(iso: string): string {
  return iso.slice(0, 10).replaceAll("-", ".");
}

const KST_PARTS = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** 원본 timestamptz 표기("2026-11-15 06:40:00+09")를 그대로 받아 ISO로 해석 */
export function parseTimestamp(ts: string): Date {
  const m = ts.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)\s*(Z|[+-]\d{2}(?::?\d{2})?)?$/);
  if (!m) return new Date(ts);
  let tz = m[3] ?? "+09:00";
  if (/^[+-]\d{2}$/.test(tz)) tz += ":00";
  else if (/^[+-]\d{4}$/.test(tz)) tz = `${tz.slice(0, 3)}:${tz.slice(3)}`;
  return new Date(`${m[1]}T${m[2]}${tz}`);
}

function kstParts(ts: string) {
  const dt = parseTimestamp(ts);
  if (Number.isNaN(dt.getTime())) return null;
  const map: Record<string, string> = {};
  for (const p of KST_PARTS.formatToParts(dt)) map[p.type] = p.value;
  return map as { year: string; month: string; day: string; hour: string; minute: string };
}

/** timestamp → Asia/Seoul "YYYY-MM-DD" */
export function kstDateOf(ts: string): string | null {
  const p = kstParts(ts);
  return p ? `${p.year}-${p.month}-${p.day}` : null;
}

/** timestamp → Asia/Seoul "11/15 06:40" */
export function kstShort(ts: string | null | undefined): string | null {
  if (!ts) return null;
  const p = kstParts(ts);
  if (!p) return null;
  return `${Number(p.month)}/${Number(p.day)} ${p.hour}:${p.minute}`;
}

/** timestamp → Asia/Seoul "2026.11.15 06:40" */
export function kstFull(ts: string | null | undefined): string | null {
  if (!ts) return null;
  const p = kstParts(ts);
  if (!p) return null;
  return `${p.year}.${p.month}.${p.day} ${p.hour}:${p.minute}`;
}

/** 현재 시각의 한국 날짜 */
export function kstToday(now: Date = new Date()): string {
  return kstDateOf(now.toISOString()) ?? fromDayNumber(Math.floor(now.getTime() / 86400000));
}
