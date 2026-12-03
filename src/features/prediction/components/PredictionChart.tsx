import { memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import type { AxisRow, TurningPoint } from "../data/calc";
import { axisExtrema, closedRuns, formatPrice, pricePerKg, turningLabel } from "../data/calc";
import { korMonthDay, md, mdDow } from "../data/dates";

/**
 * 가격 예측 차트 — 연속 달력 날짜 축.
 * - 빠진 날짜는 null 그대로: 선·범위 띠를 끊고 보간하지 않는다.
 * - 과거 실제선(실선) / 미래 중앙 예상가(점선) / 90% 예측 범위 띠(원본 price_90 하한~상한, 없으면 띠 없음).
 * - 가격 글자(축·툴팁·라벨)는 표시 단계에서만 정수 반올림. 좌표·범위·극값 판정은 원값.
 * - 휴장: 과거는 확인된 market_holiday, 미래는 is_market_closed만. 연속 휴장은 한 구간으로 묶어 보이는 부분 중앙에 "휴장" 한 번, 선·띠는 끊는다.
 * - 최고·최저 예상가: 예측 묶음 전체 유효 median 극값 날짜의 중앙선 좌표에 점, 라벨·점 실행 시 그 날짜 선택(뷰 밖이면 이동).
 * - 거래량: 가격 아래 별도 영역(같은 날짜축·확대/이동 공유), 실제 trade_volume_kg만, 자기 영역에서만 높이 정규화.
 * - 핀치·휠 = 확대/축소, 드래그 = 이동, 키보드 ←/→ 날짜 이동 · Enter 선택 · +/- 확대.
 * - 흐름 변화(원본 전환점): 모두 작은 금색 점, 상시 글자 없음. 선택된 점만 링+"반등/조정/흐름 변화 예상" 문구.
 * - 선택은 index가 아닌 date로 연결한다. 목록 등 바깥에서는 ref의 focusDate(date)로 같은 선택을 연다.
 */

const MAX_PAST_DAYS = 90;
const TAP_MOVE_PX = 8;
const PINCH_STEP_RATIO = 1.2;
const PAD = { top: 30, right: 14, left: 48 };
/** 가격 영역 높이 */
const PRICE_H = 160;
/** 거래량 영역 (가격 영역 아래) */
const VOL_TOP = PAD.top + PRICE_H + 24;
const VOL_H = 44;
const AXIS_Y = VOL_TOP + VOL_H + 16;
const H = AXIS_Y + 6;
/** 가격 축 눈금 간격 (정수만 — 축 글자를 정수로 표시) */
const Y_STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000];

const ACTUAL = "#495057";
const PRED = "#2E7A2E";
const UP = "#E03B3B";
const DOWN = "#1971C2";
const TURN = "#C9A227";
const REC = "#145A3A";
const VOL_FILL = "rgba(108,117,125,0.45)";
const FOCUS = "#212529";
const BAND_FILL = "rgba(58,138,58,0.18)";
const CLOSED_FILL = "rgba(173,181,189,0.13)";
/** 어두운 툴팁 위 상한/하한 색 (#111827 대비 4.5:1 이상) */
const TIP_UP = "#FF8A8A";
const TIP_DOWN = "#7CC4FF";

type ZoomLevel = -1 | 0 | 1;
interface Win {
  start: number;
  span: number;
}

/** 같은 예측 묶음(resetKey)으로 다시 그려질 때(예: 시세 화면에서 복귀) 확대/이동 범위를 되살리기 위한 마지막 뷰 */
const VIEW_KEY = "agdict:predictionChartViews";
type SavedView = { level: ZoomLevel; win: Win };
/**
 * 예측 묶음(resetKey)별 마지막 확대/이동. 같은 묶음으로 다시 그려질 때(시세 화면 복귀·새로고침 후 복귀) 되살린다.
 * 묶음별로 따로 보관해 잠깐 다른 묶음이 그려져도 덮어쓰지 않는다 (최근 10개, sessionStorage).
 */
const savedViews: Map<string, SavedView> = readStoredViews();
function readStoredViews(): Map<string, SavedView> {
  const out = new Map<string, SavedView>();
  try {
    if (typeof window === "undefined") return out;
    const arr = JSON.parse(window.sessionStorage.getItem(VIEW_KEY) ?? "[]") as Array<[unknown, { level?: unknown; win?: { start?: unknown; span?: unknown } }]>;
    for (const [key, v] of Array.isArray(arr) ? arr : []) {
      const start = Number(v?.win?.start);
      const span = Number(v?.win?.span);
      if (typeof key !== "string" || (v.level !== -1 && v.level !== 0 && v.level !== 1) || !Number.isFinite(start) || !Number.isFinite(span) || span < 1) continue;
      out.set(key, { level: v.level, win: { start, span } });
    }
  } catch {
    /* 손상된 값은 무시 */
  }
  return out;
}
function saveView(key: string, v: SavedView) {
  savedViews.delete(key);
  savedViews.set(key, v);
  while (savedViews.size > 10) savedViews.delete(savedViews.keys().next().value as string);
  try {
    window.sessionStorage.setItem(VIEW_KEY, JSON.stringify([...savedViews]));
  } catch {
    /* 저장 불가 환경은 무시 */
  }
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

export interface PredictionChartProps {
  rows: AxisRow[];
  unitKg: number | null;
  horizon: number;
  selectedDate: string | null;
  recommendedDate: string | null;
  turning: TurningPoint[];
  onSelectDate: (date: string) => void;
  /**
   * 차트 묶음 식별자(예측 ID·시장·기간). 이 값이 바뀔 때만 확대/이동·툴팁을 초기화한다.
   * 날짜 선택·관점·수량·비교 조건 변경으로는 초기화하지 않는다.
   */
  resetKey: string;
  ref?: Ref<PredictionChartHandle>;
}

export interface PredictionChartHandle {
  /** 차트 점을 누른 것과 같은 선택(보조선·툴팁·선택일). 뷰 밖이면 배율은 그대로 두고 그 날짜가 보이게 이동만 */
  focusDate: (date: string) => void;
}

type Tip = { i: number; kind: "price" | "vol" };

function PredictionChartBase({ rows, unitKg, horizon, selectedDate, recommendedDate, turning, onSelectDate, resetKey, ref }: PredictionChartProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  const [tip, setTip] = useState<Tip | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth || 340));
    ro.observe(el);
    setWidth(el.clientWidth || 340);
    return () => ro.disconnect();
  }, []);

  const kg = useCallback((v: number | null) => pricePerKg(v, unitKg), [unitKg]);
  const total = rows.length;
  const baseIdx = Math.max(0, rows.findIndex((r) => r.future) - 1);
  const futureCount = total - 1 - baseIdx;
  const N = Math.max(1, Math.min(horizon, futureCount));
  const minStart = Math.max(0, baseIdx - MAX_PAST_DAYS);
  const maxEnd = total - 1;
  const idxOf = useMemo(() => new Map(rows.map((r, i) => [r.date, i])), [rows]);
  const turnByDate = useMemo(() => new Map(turning.map((t) => [t.date, t])), [turning]);
  // 열린 예상가 툴팁은 선택일이 바뀌어도 닫지 않고 새 선택일로 갱신한다
  useEffect(() => {
    if (!selectedDate) return;
    const i = idxOf.get(selectedDate);
    if (i == null) return;
    setTip((t) => (t && t.kind === "price" && t.i !== i && rows[t.i]?.future ? { i, kind: "price" } : t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, idxOf]);

  const winForLevel = useCallback(
    (lv: ZoomLevel): Win => {
      const availPast = Math.min(MAX_PAST_DAYS, baseIdx);
      const past = lv === -1 ? Math.min(Math.ceil(N / 2), availPast) : lv === 1 ? Math.min(3 * N, availPast) : Math.min(N, availPast);
      const fut = lv === -1 ? Math.ceil(futureCount / 2) : futureCount;
      return { start: baseIdx - past, span: past + fut + 1 };
    },
    [N, baseIdx, futureCount],
  );

  const defaultWin = useMemo(() => winForLevel(0), [winForLevel]);
  const restoredView = savedViews.get(resetKey);
  const restored = !!restoredView;
  const [level, setLevel] = useState<ZoomLevel>(() => restoredView?.level ?? 0);
  const [win, setWin] = useState<Win>(() => restoredView?.win ?? defaultWin);
  // 품목·시장·기간(실제 예측 묶음)이 바뀔 때만 초기화. 같은 묶음으로 다시 마운트되면 마지막 뷰 유지
  const defaultWinRef = useRef(defaultWin);
  defaultWinRef.current = defaultWin;
  const mounted = useRef(false);
  const viewKey = useRef(resetKey);
  useEffect(() => {
    viewKey.current = resetKey;
    if (!mounted.current) {
      mounted.current = true;
      if (restored) return;
    }
    // 다른 묶음으로 바뀌면: 그 묶음의 저장된 뷰가 있으면 사용, 없으면 기본
    const v = savedViews.get(resetKey);
    setLevel(v?.level ?? 0);
    setWin(v?.win ?? defaultWinRef.current);
    setTip(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);
  // 사용자가 바꾼 뷰만 현재 묶음에 저장 (묶음 전환 직후의 이전 값은 저장하지 않음)
  useEffect(() => {
    if (viewKey.current !== resetKey) return;
    saveView(resetKey, { level, win });
  }, [resetKey, level, win]);

  const fix = useCallback(
    (w: Win): Win => ({ span: w.span, start: clamp(w.start, minStart, Math.max(minStart, maxEnd - (w.span - 1))) }),
    [minStart, maxEnd],
  );
  const stepZoom = useCallback(
    (dir: 1 | -1) => {
      setLevel((lv) => {
        const next = clamp(lv + dir, -1, 1) as ZoomLevel;
        if (next === lv) return lv;
        setWin(fix(winForLevel(next)));
        setTip(null);
        return next;
      });
    },
    [fix, winForLevel],
  );

  const plotW = Math.max(10, width - PAD.left - PAD.right);
  const plotH = PRICE_H;
  const denom = Math.max(1, win.span - 1);
  const xOf = (i: number) => PAD.left + ((i - win.start) / denom) * plotW;

  const visLo = Math.max(0, Math.floor(win.start));
  const visHi = Math.min(total - 1, Math.ceil(win.start + win.span - 1));
  const visible = rows.slice(visLo, visHi + 1).map((r, k) => ({ r, i: visLo + k }));

  const [yMin, yMax, yStep] = useMemo(() => {
    const vals: number[] = [];
    for (const { r } of visible) {
      for (const v of [r.actual, r.median, r.p90?.[0] ?? null, r.p90?.[1] ?? null]) {
        const k = kg(v);
        if (k != null) vals.push(k);
      }
    }
    if (!vals.length) return [0, 1, 1];
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    const range = Math.max(hi - lo, Math.abs(hi) * 0.02, 1);
    const step = Y_STEPS.find((s) => range / s <= 5) ?? 5000;
    let a = Math.floor(lo / step) * step;
    let b = Math.ceil(hi / step) * step;
    if (a === b) {
      a -= step;
      b += step;
    }
    return [a, b, step];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visLo, visHi, rows, unitKg]);
  const yOf = (v: number) => PAD.top + (1 - (v - yMin) / (yMax - yMin || 1)) * plotH;

  // 거래량: trade_volume_kg만 사용. null = 막대 없음, 0 = 0, 미래 = 없음. 보이는 범위에서 자기 영역만 정규화
  const volMax = Math.max(1, ...visible.filter(({ r }) => !r.future && r.volumeKg != null).map(({ r }) => r.volumeKg!));
  const barW = Math.min(14, Math.max(1.5, (plotW / Math.max(1, win.span)) * 0.6));
  const volH = (v: number) => (v / volMax) * VOL_H;
  const cellW = plotW / denom;

  // ── 경로: null에서 끊는다 (보간 없음)
  const segments = (pick: (r: AxisRow) => number | null) => {
    const segs: Array<Array<[number, number]>> = [];
    let cur: Array<[number, number]> = [];
    rows.forEach((r, i) => {
      const v = kg(pick(r));
      if (v == null) {
        if (cur.length) segs.push(cur);
        cur = [];
      } else cur.push([xOf(i), yOf(v)]);
    });
    if (cur.length) segs.push(cur);
    return segs;
  };
  const pathOf = (pts: Array<[number, number]>) => pts.map(([x, y], k) => `${k ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
  const actualSegs = segments((r) => (r.future ? null : r.actual));
  const predSegs = segments((r) => (r.future ? r.median : null));
  const bandSegs = (() => {
    const segs: Array<Array<{ x: number; lo: number; hi: number }>> = [];
    let cur: Array<{ x: number; lo: number; hi: number }> = [];
    rows.forEach((r, i) => {
      const lo = r.p90 ? kg(r.p90[0]) : null;
      const hi = r.p90 ? kg(r.p90[1]) : null;
      if (lo == null || hi == null) {
        if (cur.length) segs.push(cur);
        cur = [];
      } else cur.push({ x: xOf(i), lo: yOf(lo), hi: yOf(hi) });
    });
    if (cur.length) segs.push(cur);
    return segs;
  })();

  const lastActualIdx = (() => {
    for (let i = baseIdx; i >= 0; i--) if (rows[i]?.actual != null) return i;
    return -1;
  })();
  const firstPredIdx = baseIdx + 1 < total ? baseIdx + 1 : -1;

  // 최고/최저: 예측 묶음 전체의 유효 median (보이는 범위로 다시 뽑지 않음). 라벨은 동률 중 날짜순 첫 지점
  const extrema = useMemo(() => axisExtrema(rows), [rows]);
  const maxI = extrema ? idxOf.get(extrema.max.dates[0]!) : undefined;
  const minI = extrema ? idxOf.get(extrema.min.dates[0]!) : undefined;
  const maxSet = useMemo(() => new Set(extrema?.max.dates ?? []), [extrema]);
  const minSet = useMemo(() => new Set(extrema?.min.dates ?? []), [extrema]);
  const runs = useMemo(() => closedRuns(rows), [rows]);
  const inPlot = (i: number) => xOf(i) >= PAD.left - 0.5 && xOf(i) <= PAD.left + plotW + 0.5;

  // ── 제스처
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ startWin: Win; startX: number; startY: number; moved: boolean; pinchDist?: number; pinchDone?: boolean; t: number } | null>(null);
  const localXY = (cx: number, cy: number) => {
    const r = wrapRef.current?.getBoundingClientRect();
    return r ? [cx - r.left, cy - r.top] : [cx, cy];
  };
  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const list = [...ptrs.current.values()];
    if (list.length === 1) gesture.current = { startWin: win, startX: e.clientX, startY: e.clientY, moved: false, t: Date.now() };
    else if (list.length === 2 && gesture.current) {
      const [a, b] = list;
      gesture.current = { ...gesture.current, startWin: win, moved: true, pinchDist: Math.abs(a!.x - b!.x) || 1, pinchDone: false };
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!ptrs.current.has(e.pointerId) || !gesture.current) return;
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    const list = [...ptrs.current.values()];
    if (list.length >= 2 && g.pinchDist) {
      if (g.pinchDone) return;
      const ratio = (Math.abs(list[0]!.x - list[1]!.x) || 1) / g.pinchDist;
      if (ratio > PINCH_STEP_RATIO) {
        g.pinchDone = true;
        stepZoom(-1);
      } else if (ratio < 1 / PINCH_STEP_RATIO) {
        g.pinchDone = true;
        stepZoom(1);
      }
      return;
    }
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (!g.moved && Math.abs(dx) < TAP_MOVE_PX && Math.abs(dy) < TAP_MOVE_PX) return;
    if (!g.moved && Math.abs(dy) > Math.abs(dx)) {
      ptrs.current.delete(e.pointerId);
      gesture.current = null;
      return;
    }
    if (!g.moved) setTip(null);
    g.moved = true;
    setWin(fix({ span: g.startWin.span, start: g.startWin.start - dx * (denom / plotW) }));
  };

  // 가격·거래량 영역 어느 쪽을 눌러도 같은 날짜를 탐색한다 (미래 날짜는 선택일로도 반영)
  const choose = (i: number, kind: Tip["kind"]) => {
    setTip({ i, kind });
    const r = rows[i];
    if (r?.future) onSelectDate(r.date);
  };

  // 최고·최저 라벨/점 실행: 그 날짜를 선택(보조선·툴팁·선택일 카드 동시 갱신). 뷰 밖이면 같은 확대 단계로 그 날짜가 보이게 이동
  const selectExtreme = (i: number) => {
    if (!inPlot(i)) setWin(fix({ span: win.span, start: i - Math.floor(win.span / 2) }));
    choose(i, "price");
  };
  // 목록 행 선택: 같은 날짜를 차트에서 누른 것과 동일하게 (화면 스크롤은 하지 않음)
  useImperativeHandle(ref, () => ({
    focusDate: (date: string) => {
      const i = idxOf.get(date);
      if (i != null) selectExtreme(i);
    },
  }));

  const tapAt = (cx: number, cy: number) => {
    const [x, y] = localXY(cx, cy) as [number, number];
    const kind: Tip["kind"] = y >= VOL_TOP - 8 ? "vol" : "price";
    let best = -1;
    let bd = Infinity;
    for (const { i } of visible) {
      const d = Math.abs(xOf(i) - x);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    if (best < 0 || bd > 30) {
      setTip(null);
      return;
    }
    choose(best, kind);
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const g = gesture.current;
    const wasSingle = ptrs.current.size === 1;
    ptrs.current.delete(e.pointerId);
    if (g && wasSingle && !g.moved && Date.now() - g.t < 500) tapAt(e.clientX, e.clientY);
    if (ptrs.current.size === 0) gesture.current = null;
    else if (ptrs.current.size === 1 && g) {
      const [p] = [...ptrs.current.values()];
      gesture.current = { startWin: win, startX: p!.x, startY: p!.y, moved: true, t: Date.now() };
    }
  };

  const wheelRef = useRef<(e: WheelEvent) => void>(() => {});
  const lastWheel = useRef(0);
  wheelRef.current = (e: WheelEvent) => {
    const now = Date.now();
    if (now - lastWheel.current < 350 || Math.abs(e.deltaY) < 2) return;
    lastWheel.current = now;
    stepZoom(e.deltaY < 0 ? -1 : 1);
  };
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const h = (e: WheelEvent) => {
      e.preventDefault();
      wheelRef.current(e);
    };
    el.addEventListener("wheel", h, { passive: false });
    return () => el.removeEventListener("wheel", h);
  }, []);
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const el = wrapRef.current;
      if (el && !el.contains(e.target as Node)) setTip(null);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  // 키보드 접근
  const onKeyDown = (e: React.KeyboardEvent) => {
    const cur = tip?.i ?? (selectedDate ? idxOf.get(selectedDate) : undefined) ?? baseIdx;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const next = clamp(cur + (e.key === "ArrowLeft" ? -1 : 1), minStart, maxEnd);
      setTip((t) => ({ i: next, kind: t?.kind ?? "price" }));
      if (next < win.start || next > win.start + win.span - 1) setWin(fix({ span: win.span, start: next - Math.floor(win.span / 2) }));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(cur, tip?.kind ?? "price");
    } else if (e.key === "+" || e.key === "=") stepZoom(-1);
    else if (e.key === "-") stepZoom(1);
    else if (e.key === "Escape") setTip(null);
  };

  const isDefault = level === 0 && Math.abs(win.start - fix(defaultWin).start) < 0.3 && Math.abs(win.span - defaultWin.span) < 0.3;
  const resetView = () => {
    setLevel(0);
    setWin(fix(defaultWin));
    setTip(null);
  };

  const xTicks = (() => {
    const days = visHi - visLo;
    const step = [1, 2, 3, 5, 7, 10, 14, 15, 20, 30].find((s) => days / s <= 5) ?? 30;
    const out: number[] = [];
    const anchor = firstPredIdx >= 0 ? firstPredIdx : baseIdx;
    for (let k = Math.ceil((visLo - anchor) / step); k <= Math.floor((visHi - anchor) / step); k++) {
      const i = anchor + k * step;
      if (i < 0 || i >= total) continue;
      if (xOf(i) > PAD.left + plotW - 14 && i !== anchor) continue;
      out.push(i);
    }
    return out;
  })();
  const yTicks: number[] = [];
  for (let v = yMin; v <= yMax + 1e-9; v += yStep) yTicks.push(v);

  const boundaryX = firstPredIdx >= 0 ? xOf(firstPredIdx) - (plotW / denom) / 2 : null;
  const showBoundary = boundaryX != null && boundaryX >= PAD.left && boundaryX <= PAD.left + plotW;

  // ── 툴팁: 가격·거래량 어느 영역에서 열어도 같은 날짜 정보를 보여준다
  const kgVol = (v: number) => `${v.toLocaleString("ko-KR")}kg`;
  const tipNode = (() => {
    if (!tip) return null;
    const r = rows[tip.i];
    if (!r) return null;
    const x = xOf(tip.i);
    let y = PAD.top + plotH / 2;
    const lines: React.ReactNode[] = [<div key="d" className="font-bold">{mdDow(r.date)}</div>];
    const t = turnByDate.get(r.date);
    if (r.status === "closed") {
      lines.push(<div key="c" className="mt-0.5">휴장</div>);
    } else if (r.status === "noData" || r.status === "noForecast") {
      lines.push(<div key="n" className="mt-0.5">가격 정보 없음</div>);
    } else if (r.status === "actual") {
      y = yOf(kg(r.actual)!);
      lines.push(<TipRow key="a" label="실제 시세" value={`${formatPrice(kg(r.actual))}원/kg`} strong />);
    } else {
      y = yOf(kg(r.median)!);
      if (r.p90) lines.push(<TipRow key="h" label="예측 상한" value={`${formatPrice(kg(r.p90[1]))}원/kg`} color={TIP_UP} />);
      lines.push(<TipRow key="m" label="예상 시세" value={`${formatPrice(kg(r.median))}원/kg`} strong />);
      if (r.p90) {
        lines.push(<TipRow key="l" label="예측 하한" value={`${formatPrice(kg(r.p90[0]))}원/kg`} color={TIP_DOWN} />);
        lines.push(<div key="r90" className="mt-0.5 text-[#CED4DA]">90% 예측 범위</div>);
      } else lines.push(<div key="nr" className="mt-0.5 text-[#CED4DA]">이 날짜는 범위 정보가 없어요</div>);
      if (extrema?.same && maxSet.has(r.date)) lines.push(<div key="ex" className="mt-0.5 font-bold">최고·최저 예상가</div>);
      else {
        if (maxSet.has(r.date)) lines.push(<div key="exh" className="mt-0.5 font-bold" style={{ color: TIP_UP }}>최고 예상가{maxSet.size > 1 ? " · 동률" : ""}</div>);
        if (minSet.has(r.date)) lines.push(<div key="exl" className="mt-0.5 font-bold" style={{ color: TIP_DOWN }}>최저 예상가{minSet.size > 1 ? " · 동률" : ""}</div>);
      }
    }
    // 실제 날짜만 거래량 (미래 거래량은 만들지 않음)
    if (!r.future) lines.push(<TipRow key="v" label="거래량" value={r.volumeKg == null ? "정보 없음" : kgVol(r.volumeKg)} />);
    // 흐름 변화 안내: 원본 날짜에 "전후"를 붙여 위 가격 조회 날짜(11/20(금))와 구분
    if (t && r.status === "forecast") lines.push(<div key="t" className="mt-0.5 font-bold text-[#F5D565]">{korMonthDay(r.date)} 전후 {turningLabel(t.type)}</div>);
    if (r.date === recommendedDate) lines.push(<div key="rec" className="mt-0.5 font-bold text-[#A6F0CB]">추천일</div>);
    if (tip.kind === "vol") y = VOL_TOP;
    // 좁은 폭에서도 "3,191.5원/kg"가 숫자·단위 사이에서 줄바꿈되지 않도록 행은 nowrap, 폭은 차트 안에서만
    const bw = Math.max(150, Math.min(204, width - 4));
    const left = clamp(x - bw / 2, 2, Math.max(2, width - bw - 2));
    return (
      <div
        role="tooltip"
        className="pointer-events-none absolute z-10 rounded-[10px] bg-[#111827] px-2.5 py-2 text-meta leading-snug text-white shadow-lg"
        style={{ left, width: bw, bottom: H - clamp(y, PAD.top + 40, H) + 10 }}
      >
        {lines}
      </div>
    );
  })();

  const selIdx = selectedDate ? idxOf.get(selectedDate) : undefined;
  const recIdx = recommendedDate ? idxOf.get(recommendedDate) : undefined;
  // 날짜 포커스: 열린 툴팁 날짜, 없으면 선택일
  const focusIdx = tip ? tip.i : selIdx;
  const focusRow = focusIdx != null ? rows[focusIdx] : undefined;
  const focusPrice = focusRow ? kg(focusRow.future ? focusRow.median : focusRow.actual) : null;
  const focusIn = focusIdx != null && inPlot(focusIdx);

  // 보이는 날짜 배지: 실제 플롯 안에 들어온 첫/마지막 날짜
  const firstVis = clamp(Math.ceil(win.start - 1e-6), 0, total - 1);
  const lastVis = clamp(Math.floor(win.start + win.span - 1 + 1e-6), 0, total - 1);

  // 최고·최저 라벨 (원/kg 명시). 대표 날짜 = 동률 중 날짜순 첫 날짜. 뷰 밖이면 가장자리에 고정 라벨(실행 시 그 날짜로 이동)
  const priceText = (v: number) => `${formatPrice(kg(v))}원/kg`;
  const tieText = (n: number) => (n > 1 ? ` · 동률 ${n}일` : "");
  const extremaLabels: Array<{ i: number; date: string; value: number; text: string; color: string; below: boolean; key: string; aria: string }> = [];
  if (extrema) {
    if (extrema.same) {
      if (maxI != null)
        extremaLabels.push({ i: maxI, date: extrema.max.dates[0]!, value: extrema.max.value, text: `최고·최저 예상가 ${priceText(extrema.max.value)}`, color: "#495057", below: false, key: "same", aria: `최고·최저 예상가 동일 ${priceText(extrema.max.value)}` });
    } else {
      if (maxI != null)
        extremaLabels.push({ i: maxI, date: extrema.max.dates[0]!, value: extrema.max.value, text: `최고 예상가 ${priceText(extrema.max.value)}${tieText(extrema.max.dates.length)}`, color: UP, below: false, key: "max", aria: `최고 예상가 ${priceText(extrema.max.value)}${tieText(extrema.max.dates.length)}` });
      if (minI != null)
        extremaLabels.push({ i: minI, date: extrema.min.dates[0]!, value: extrema.min.value, text: `최저 예상가 ${priceText(extrema.min.value)}${tieText(extrema.min.dates.length)}`, color: DOWN, below: true, key: "min", aria: `최저 예상가 ${priceText(extrema.min.value)}${tieText(extrema.min.dates.length)}` });
    }
  }
  const placedLabels = extremaLabels.map((l) => {
    const visibleNow = inPlot(l.i);
    const minX = PAD.left;
    const maxX = PAD.left + plotW;
    if (visibleNow) {
      const px = xOf(l.i);
      const py = yOf(kg(l.value)!);
      // 아래/위 공간이 부족하면 반대쪽에 둔다 (데이터 좌표는 옮기지 않음)
      let ly = l.below ? py + 22 : py - 22;
      if (!l.below && ly < PAD.top + 6) ly = py + 22;
      if (l.below && ly > PAD.top + plotH - 4) ly = py - 22;
      return { ...l, pinned: null as null | "left" | "right", px, py, ...calloutBox(l.text, px, ly, minX, maxX) };
    }
    const side: "left" | "right" = xOf(l.i) < PAD.left ? "left" : "right";
    const text = side === "left" ? `‹ ${l.text}` : `${l.text} ›`;
    // 위쪽 고정 라벨은 휴장 글자 줄(PAD.top+11) 아래에 둔다
    const ly = l.below ? PAD.top + plotH - 10 : PAD.top + 28;
    return { ...l, text, pinned: side, px: null, py: null, ...calloutBox(text, side === "left" ? minX : maxX, ly, minX, maxX) };
  });
  const extremaDesc = extrema
    ? extrema.same
      ? `예측 기간 최고·최저 예상가 동일 ${priceText(extrema.max.value)}`
      : `예측 기간 최고 예상가 ${priceText(extrema.max.value)} (${extrema.max.dates.map(md).join(", ")}${extrema.max.dates.length > 1 ? " 동률" : ""}), 최저 예상가 ${priceText(extrema.min.value)} (${extrema.min.dates.map(md).join(", ")}${extrema.min.dates.length > 1 ? " 동률" : ""})`
    : "";
  // 겹침 구분(안쪽→바깥): 추천 다이아몬드 또는 금색 점 → (둘 다면) 금색 링 → 선택 링 → 최고·최저 링
  const rings = (r: AxisRow, focused: boolean) => {
    const isRec = r.date === recommendedDate;
    const isTurn = turnByDate.has(r.date);
    let edge = isRec ? 7 : isTurn ? 3.5 : 0;
    const inner = edge > 0;
    const turnRing = isRec && isTurn ? (edge += 3) : null;
    const sel = focused && inner ? (edge += 3) : null;
    const ex = inner || focused ? Math.max(edge, 5) + 3 : null;
    return { inner, turnRing, sel, ex };
  };
  const focusTurn = focusIdx != null && focusIn && focusRow?.status === "forecast" ? turnByDate.get(focusRow.date) : undefined;

  const hasClosed = rows.some((r) => r.status === "closed");

  return (
    <div>
      <div className="flex min-h-11 items-center justify-between gap-2">
        <span className="text-meta font-semibold tabular-nums text-[#495057]">
          {rows[firstVis] && rows[lastVis] ? `${md(rows[firstVis]!.date)} ~ ${md(rows[lastVis]!.date)}` : ""}
        </span>
        {!isDefault ? (
          <button
            type="button"
            onClick={resetView}
            aria-label="선택한 예측 기간 전체 보기"
            className="inline-flex h-11 shrink-0 items-center justify-center rounded-lg border border-[#DEE2E6] bg-white px-3 text-meta font-bold text-[#495057] focus-visible:outline-2 focus-visible:outline-[#2E9E6B]"
          >
            전체 기간
          </button>
        ) : null}
      </div>

      <div
        ref={wrapRef}
        className="relative mt-1 select-none rounded-lg focus-visible:outline-2 focus-visible:outline-[#2E9E6B]"
        style={{ height: H, touchAction: "pan-y" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        tabIndex={0}
        role="application"
        aria-label="가격 예측 차트. 좌우 화살표로 날짜 이동, Enter로 선택, 더하기·빼기로 확대·축소, Esc로 툴팁 닫기"
        aria-describedby={extremaDesc ? "pc-extrema-desc" : undefined}
      >
        {extremaDesc ? (
          <span id="pc-extrema-desc" className="sr-only">
            {extremaDesc}
          </span>
        ) : null}
        <svg width={width} height={H} className="block" aria-hidden>
          <defs>
            <clipPath id="pc-clip">
              <rect x={PAD.left} y={0} width={plotW} height={H} />
            </clipPath>
          </defs>
          {yTicks.map((v, k) => (
            <g key={k}>
              <line x1={PAD.left} x2={PAD.left + plotW} y1={yOf(v)} y2={yOf(v)} stroke="#F1F3F5" />
              <text x={PAD.left - 6} y={yOf(v) + 4} textAnchor="end" fontSize={10} fill="#868E96">
                {formatPrice(v)}
              </text>
            </g>
          ))}
          <text x={4} y={12} fontSize={10} fill="#6C757D">원/kg</text>

          {/* 거래량 영역 제목·축 (가격 Y축과 분리) */}
          <text x={4} y={VOL_TOP - 5} fontSize={10} fontWeight={700} fill="#495057">거래량 (kg)</text>
          <text x={PAD.left - 6} y={VOL_TOP + 8} textAnchor="end" fontSize={9} fill="#868E96">
            {volMax > 1 ? formatCompactKg(volMax) : ""}
          </text>
          <line x1={PAD.left} x2={PAD.left + plotW} y1={VOL_TOP + VOL_H} y2={VOL_TOP + VOL_H} stroke="#E9ECEF" />

          <g clipPath="url(#pc-clip)">
            {/* 휴장: 연속 휴장일은 한 구간(옅은 면)으로 묶고, 보이는 부분 중앙에 "휴장" 한 번 (폭이 좁으면 생략) */}
            {runs.map(([a, b]) => {
              if (b < visLo - 1 || a > visHi + 1) return null;
              const x0 = xOf(a) - cellW / 2;
              const x1 = xOf(b) + cellW / 2;
              const v0 = Math.max(x0, PAD.left);
              const v1 = Math.min(x1, PAD.left + plotW);
              return (
                <g key={`c-${a}`}>
                  <rect x={x0} y={PAD.top} width={x1 - x0} height={VOL_TOP + VOL_H - PAD.top} fill={CLOSED_FILL} />
                  {v1 - v0 >= 24 ? (
                    <text x={(v0 + v1) / 2} y={PAD.top + 11} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="#6C757D">
                      휴장
                    </text>
                  ) : null}
                </g>
              );
            })}
            {visible.map(({ r, i }) =>
              !r.future && r.volumeKg != null ? (
                <rect key={`v-${i}`} x={xOf(i) - barW / 2} y={VOL_TOP + VOL_H - volH(r.volumeKg)} width={barW} height={volH(r.volumeKg)} rx={1.5} fill={VOL_FILL} />
              ) : null,
            )}
            {showBoundary ? <line x1={boundaryX!} x2={boundaryX!} y1={PAD.top - 6} y2={VOL_TOP + VOL_H} stroke="#94A3B8" strokeDasharray="3 3" /> : null}
            {/* 날짜 보조선: 가격·거래량 영역 모두 정렬 */}
            {focusIn ? <line x1={xOf(focusIdx!)} x2={xOf(focusIdx!)} y1={PAD.top} y2={VOL_TOP + VOL_H} stroke={FOCUS} strokeOpacity={0.45} strokeWidth={1} /> : null}

            {bandSegs.map((seg, k) =>
              seg.length === 1 ? (
                <rect key={`b-${k}`} x={seg[0]!.x - 4} y={seg[0]!.hi} width={8} height={Math.max(1, seg[0]!.lo - seg[0]!.hi)} rx={3} fill={BAND_FILL} />
              ) : (
                <path
                  key={`b-${k}`}
                  d={pathOf(seg.map((p) => [p.x, p.hi])) + [...seg].reverse().map((p) => `L${p.x.toFixed(1)},${p.lo.toFixed(1)}`).join("") + "Z"}
                  fill={BAND_FILL}
                />
              ),
            )}
            {actualSegs.map((seg, k) =>
              seg.length === 1 ? (
                <circle key={`a-${k}`} cx={seg[0]![0]} cy={seg[0]![1]} r={3} fill={ACTUAL} />
              ) : (
                <path key={`a-${k}`} d={pathOf(seg)} fill="none" stroke={ACTUAL} strokeWidth={2.2} strokeLinejoin="round" />
              ),
            )}
            {predSegs.map((seg, k) =>
              seg.length === 1 ? (
                <circle key={`p-${k}`} cx={seg[0]![0]} cy={seg[0]![1]} r={3} fill="#fff" stroke={PRED} strokeWidth={2} />
              ) : (
                <path key={`p-${k}`} d={pathOf(seg)} fill="none" stroke={PRED} strokeWidth={2.4} strokeDasharray="5 4" strokeLinejoin="round" />
              ),
            )}

            {/* 흐름 변화: 원본 날짜의 중앙 예상가 위에 작은 금색 점 (상시 글자 없음) */}
            {turning.map((t) => {
              const i = idxOf.get(t.date);
              const r = i != null ? rows[i] : undefined;
              if (i == null || !r || r.status !== "forecast" || r.median == null) return null;
              return <circle key={`t-${t.date}`} cx={xOf(i)} cy={yOf(kg(r.median)!)} r={3.5} fill={TURN} stroke="#fff" strokeWidth={1.2} />;
            })}
            {recIdx != null && rows[recIdx]?.median != null ? (
              <g>
                <rect x={xOf(recIdx) - 5} y={yOf(kg(rows[recIdx]!.median)!) - 5} width={10} height={10} transform={`rotate(45 ${xOf(recIdx)} ${yOf(kg(rows[recIdx]!.median)!)})`} fill={REC} stroke="#fff" strokeWidth={1.5} />
                {rings(rows[recIdx]!, false).turnRing != null ? (
                  <circle cx={xOf(recIdx)} cy={yOf(kg(rows[recIdx]!.median)!)} r={rings(rows[recIdx]!, false).turnRing!} fill="none" stroke={TURN} strokeWidth={2} />
                ) : null}
              </g>
            ) : null}
            {/* 최고(빨강)·최저(파랑) 예상가 점: 극값 날짜(동률 포함) median의 정확한 좌표 */}
            {visible.map(({ r, i }) => {
              if (!r.future || r.median == null || !inPlot(i)) return null;
              const isMax = maxSet.has(r.date);
              const isMin = minSet.has(r.date);
              if (!isMax && !isMin) return null;
              const color = extrema?.same ? "#495057" : isMax ? UP : DOWN;
              const cx = xOf(i);
              const cy = yOf(kg(r.median)!);
              const ring = rings(r, focusIdx === i).ex;
              return ring != null ? (
                <circle key={`ex-${i}`} cx={cx} cy={cy} r={ring} fill="none" stroke={color} strokeWidth={2} />
              ) : (
                <circle key={`ex-${i}`} cx={cx} cy={cy} r={4.5} fill={color} stroke="#fff" strokeWidth={1.5} />
              );
            })}
            {/* 선택점: 실제가/median의 정확한 좌표에만 (휴장·미제공은 보조선만) */}
            {focusIn && focusPrice != null && focusRow ? (
              <circle
                cx={xOf(focusIdx!)}
                cy={yOf(focusPrice)}
                r={rings(focusRow, true).sel ?? 5}
                fill={rings(focusRow, true).inner ? "none" : "#fff"}
                stroke={FOCUS}
                strokeWidth={2}
              />
            ) : null}
            {/* 선택된 흐름 변화만 문구. 같은 날짜에 최고·최저 라벨이 있으면 겹치지 않게 생략(툴팁에서 함께 확인) */}
            {focusTurn && focusPrice != null && !placedLabels.some((l) => l.i === focusIdx && l.pinned == null) ? (
              <text
                x={clamp(xOf(focusIdx!), PAD.left + 30, PAD.left + plotW - 30)}
                y={Math.max(PAD.top - 2, yOf(focusPrice) - (rings(focusRow!, true).sel ?? 5) - (maxSet.has(focusRow!.date) || minSet.has(focusRow!.date) ? 9 : 6))}
                textAnchor="middle"
                fontSize={10}
                fontWeight={800}
                fill="#8A6D0B"
                stroke="#fff"
                strokeWidth={3}
                paintOrder="stroke"
              >
                {turningLabel(focusTurn.type)}
              </text>
            ) : null}
          </g>

          {showBoundary ? (
            <g fontSize={10} fontWeight={700}>
              {lastActualIdx >= 0 && inPlot(lastActualIdx) ? (
                <text x={boundaryX! - 4} y={PAD.top - 12} textAnchor="end" fill="#6C757D">
                  마지막 실제 {md(rows[lastActualIdx]!.date)}
                </text>
              ) : null}
              <text x={boundaryX! + 4} y={PAD.top - 12} textAnchor="start" fill="#1F7A50">
                예측 시작 {md(rows[firstPredIdx]!.date)}
              </text>
            </g>
          ) : null}

          {placedLabels.map((l) => (
            <Callout key={l.key} box={l} point={l.px != null && l.py != null ? { x: l.px, y: l.py } : null} text={l.text} color={l.color} />
          ))}

          {xTicks.map((i) =>
            focusIn && Math.abs(xOf(i) - clamp(xOf(focusIdx!), PAD.left + 18, PAD.left + plotW - 18)) < 42 ? null : (
              <text key={`x-${i}`} x={clamp(xOf(i), PAD.left + 10, PAD.left + plotW - 10)} y={AXIS_Y} textAnchor="middle" fontSize={10.5} fill="#868E96">
                {md(rows[i]!.date)}
              </text>
            ),
          )}
          {/* 좁은 축척에서 휴장일은 날짜축 아래 작은 점으로 */}
          {cellW < 24
            ? visible.map(({ r, i }) => (r.status === "closed" && inPlot(i) ? <circle key={`cd-${i}`} cx={xOf(i)} cy={VOL_TOP + VOL_H + 4} r={1.6} fill="#ADB5BD" /> : null))
            : null}
          {/* 선택 날짜는 축 위 진한 글자로만 (검은 점·배지 없음) */}
          {focusIn ? (
            <text x={clamp(xOf(focusIdx!), PAD.left + 18, PAD.left + plotW - 18)} y={AXIS_Y} textAnchor="middle" fontSize={10.5} fontWeight={800} fill={FOCUS}>
              {md(rows[focusIdx!]!.date)}
            </text>
          ) : null}
        </svg>
        {/* 최고·최저 라벨과 점을 실행 가능한 버튼으로 (차트 드래그·탭 제스처와 분리) */}
        {placedLabels.map((l) => (
          <button
            key={`exb-${l.key}`}
            type="button"
            aria-label={`${l.aria}, ${mdDow(l.date)} 선택`}
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            onClick={() => selectExtreme(l.i)}
            className="absolute z-[5] rounded-md bg-transparent focus-visible:outline-2 focus-visible:outline-[#2E9E6B]"
            style={{ left: l.left - 4, top: l.y - 20, width: l.w + 8, height: 40 }}
          />
        ))}
        {visible.map(({ r, i }) =>
          r.future && r.median != null && inPlot(i) && (maxSet.has(r.date) || minSet.has(r.date)) ? (
            <button
              key={`exd-${i}`}
              type="button"
              tabIndex={-1}
              aria-hidden
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => selectExtreme(i)}
              className="absolute z-[5] rounded-full bg-transparent"
              style={{ left: xOf(i) - 16, top: yOf(kg(r.median)!) - 16, width: 32, height: 32 }}
            />
          ) : null,
        )}
        {tipNode}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2">
        <Legend kind="solid" color={ACTUAL} label="실제 시세" />
        <Legend kind="dash" color={PRED} label="예상 시세" />
        <Legend kind="bar" color={BAND_FILL} label="90% 예측 범위" />
        {hasClosed ? <Legend kind="bar" color="rgba(173,181,189,0.35)" label="휴장" /> : null}
        {turning.length ? <Legend kind="dot" color={TURN} label="흐름 변화" /> : null}
        {recommendedDate ? <Legend kind="diamond" color={REC} label="추천일" /> : null}
      </div>
      <p className="mt-1.5 text-meta leading-snug text-[#6C757D]">90% 예측 범위는 AI가 추정한 가격 구간(하한~상한)이에요. 실제 가격은 이 범위를 벗어날 수 있고, 가격은 원/kg 기준이에요.</p>
    </div>
  );
}

/** 거래량 축 라벨 (kg): 1만 이상은 "17만" */
function formatCompactKg(v: number): string {
  if (v >= 10000) return `${Math.round(v / 1000) / 10}만`;
  return v.toLocaleString("ko-KR");
}

function TipRow({ label, value, strong = false, color }: { label: string; value: string; strong?: boolean; color?: string }) {
  return (
    <div className={"mt-0.5 flex items-baseline justify-between gap-2 whitespace-nowrap tabular-nums" + (strong ? " font-bold" : "")} style={color ? { color } : undefined}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

function Legend({ kind, color, label }: { kind: "solid" | "dash" | "bar" | "dot" | "diamond"; color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-meta font-medium text-[#495057]">
      {kind === "bar" ? (
        <span className="inline-block h-2.5 w-2.5 rounded-[2px]" style={{ background: color }} />
      ) : kind === "dot" ? (
        <span className="inline-block h-2 w-2 rounded-full" style={{ background: color }} />
      ) : kind === "diamond" ? (
        <span className="inline-block h-2 w-2 rotate-45" style={{ background: color }} />
      ) : (
        <span className="inline-block w-4" style={{ borderTop: `2px ${kind === "dash" ? "dashed" : "solid"} ${color}` }} />
      )}
      {label}
    </span>
  );
}

/** 라벨 상자 위치: 한글은 넓게, 숫자·기호는 좁게 폭을 잡고 플롯 안으로 가둔다 */
function calloutBox(text: string, x: number, y: number, minX: number, maxX: number) {
  const w = [...text].reduce((n, ch) => n + (/[가-힣]/.test(ch) ? 10.5 : 6), 0) + 12;
  const cx = clamp(x, minX + w / 2, Math.max(minX + w / 2, maxX - w / 2));
  return { w, cx, left: cx - w / 2, y };
}

function Callout({ box, point, text, color }: { box: { w: number; cx: number; left: number; y: number }; point: { x: number; y: number } | null; text: string; color: string }) {
  const { w, cx, y } = box;
  return (
    <g style={{ pointerEvents: "none" }}>
      {/* 라벨과 실제 지점을 가는 연결선으로 (뷰 밖 고정 라벨은 연결선 없음) */}
      {point ? <line x1={point.x} y1={point.y} x2={clamp(point.x, cx - w / 2 + 4, cx + w / 2 - 4)} y2={y + (y < point.y ? 8.5 : -8.5)} stroke={color} strokeWidth={1} strokeOpacity={0.7} /> : null}
      <rect x={cx - w / 2} y={y - 8.5} width={w} height={17} rx={5} fill="#fff" stroke={color} strokeWidth={1} />
      <text x={cx} y={y + 4} textAnchor="middle" fontSize={10} fontWeight={800} fill={color}>
        {text}
      </text>
    </g>
  );
}

export const PredictionChart = memo(PredictionChartBase);
