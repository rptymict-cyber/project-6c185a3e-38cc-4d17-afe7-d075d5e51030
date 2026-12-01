import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import type { AxisRow, TurningPoint } from "../data/calc";
import { formatKgPrice, pricePerKg, TURNING_LABEL } from "../data/calc";
import { md, mdDow } from "../data/dates";

/**
 * 가격 예측 차트 — 연속 달력 날짜 축.
 * - 빠진 날짜는 null 그대로: 선·범위 띠를 끊고 보간하지 않는다.
 * - 과거 실제선(실선) / 미래 중앙 예상가(점선) / 50% 예측 범위 띠(제공 하한~상한).
 * - 핀치·휠 = 확대/축소, 드래그 = 이동, 키보드 ←/→ 날짜 이동 · Enter 선택 · +/- 확대.
 * - 선택은 index가 아닌 date로 연결한다.
 */

const MAX_PAST_DAYS = 90;
const TAP_MOVE_PX = 8;
const PINCH_STEP_RATIO = 1.2;
const H = 230;
const PAD = { top: 30, right: 14, bottom: 26, left: 48 };
const Y_STEPS = [0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000];

const ACTUAL = "#5E8F6B";
const PRED = "#2E9E6B";
const UP = "#E03B3B";
const DOWN = "#1971C2";
const TURN = "#C9A227";
const REC = "#145A3A";
const VOL_FILL = "rgba(94,143,107,0.22)";
const BAND_FILL = "rgba(46,158,107,0.20)";
const CLOSED_FILL = "rgba(173,181,189,0.22)";

type ZoomLevel = -1 | 0 | 1;
interface Win {
  start: number;
  span: number;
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
}

type Tip = { i: number; kind: "price" | "vol" };

function PredictionChartBase({ rows, unitKg, horizon, selectedDate, recommendedDate, turning, onSelectDate, resetKey }: PredictionChartProps) {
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

  const [level, setLevel] = useState<ZoomLevel>(0);
  const defaultWin = useMemo(() => winForLevel(0), [winForLevel]);
  const [win, setWin] = useState<Win>(defaultWin);
  // 품목·시장·기간(실제 예측 묶음)이 바뀔 때만 초기화
  const defaultWinRef = useRef(defaultWin);
  defaultWinRef.current = defaultWin;
  useEffect(() => {
    setLevel(0);
    setWin(defaultWinRef.current);
    setTip(null);
  }, [resetKey]);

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
  const plotH = H - PAD.top - PAD.bottom;
  const denom = Math.max(1, win.span - 1);
  const xOf = (i: number) => PAD.left + ((i - win.start) / denom) * plotW;

  const visLo = Math.max(0, Math.floor(win.start));
  const visHi = Math.min(total - 1, Math.ceil(win.start + win.span - 1));
  const visible = rows.slice(visLo, visHi + 1).map((r, k) => ({ r, i: visLo + k }));

  const [yMin, yMax, yStep] = useMemo(() => {
    const vals: number[] = [];
    for (const { r } of visible) {
      for (const v of [r.actual, r.median, r.p50?.[0] ?? null, r.p50?.[1] ?? null]) {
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

  // 거래량: trade_volume_kg만 사용. null = 막대 없음, 0 = 0
  const volMax = Math.max(1, ...rows.filter((r) => !r.future && r.volumeKg != null).map((r) => r.volumeKg!));
  const barW = Math.min(14, Math.max(1.5, (plotW / Math.max(1, win.span)) * 0.6));
  const volH = (v: number) => (v / volMax) * plotH * 0.25;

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
      const lo = r.p50 ? kg(r.p50[0]) : null;
      const hi = r.p50 ? kg(r.p50[1]) : null;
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

  // 최고/최저 (기간 내 유효 median)
  const futVals = rows.map((r, i) => ({ r, i })).filter(({ r }) => r.future && r.median != null);
  const maxF = futVals.length ? futVals.reduce((a, b) => (b.r.median! > a.r.median! ? b : a)) : null;
  const minF = futVals.length ? futVals.reduce((a, b) => (b.r.median! < a.r.median! ? b : a)) : null;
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

  const choose = (i: number, kind: Tip["kind"]) => {
    setTip({ i, kind });
    const r = rows[i];
    if (r?.future && kind === "price") onSelectDate(r.date);
  };

  const tapAt = (cx: number, cy: number) => {
    const [x, y] = localXY(cx, cy) as [number, number];
    const baseY = PAD.top + plotH;
    const hitVol = visible.find(
      ({ r, i }) => !r.future && r.volumeKg != null && Math.abs(xOf(i) - x) <= Math.max(barW / 2 + 4, 8) && y >= baseY - volH(r.volumeKg) - 4 && y <= baseY + 4,
    );
    if (hitVol && y > baseY - plotH * 0.3) {
      choose(hitVol.i, "vol");
      return;
    }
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
    choose(best, "price");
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
      setTip({ i: next, kind: "price" });
      if (next < win.start || next > win.start + win.span - 1) setWin(fix({ span: win.span, start: next - Math.floor(win.span / 2) }));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(cur, "price");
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

  // ── 툴팁
  const tipNode = (() => {
    if (!tip) return null;
    const r = rows[tip.i];
    if (!r) return null;
    const x = xOf(tip.i);
    let y = PAD.top + plotH / 2;
    const lines: React.ReactNode[] = [<div key="d" className="font-bold">{mdDow(r.date)}</div>];
    const t = turnByDate.get(r.date);
    if (tip.kind === "vol") {
      y = PAD.top + plotH - (r.volumeKg != null ? volH(r.volumeKg) : 0);
      lines.push(
        <div key="v" className="mt-0.5 tabular-nums">
          거래량 {r.volumeKg == null ? "정보 없음" : r.volumeKg >= 1000 ? `${(r.volumeKg / 1000).toLocaleString("ko-KR", { maximumFractionDigits: 1 })}톤` : `${r.volumeKg.toLocaleString("ko-KR")}kg`}
        </div>,
      );
    } else if (r.status === "closed") {
      lines.push(<div key="c" className="mt-0.5">휴장</div>);
    } else if (r.status === "noData") {
      lines.push(<div key="n" className="mt-0.5">데이터 없음</div>);
    } else if (r.status === "noForecast") {
      lines.push(<div key="n" className="mt-0.5">예측 정보 없음</div>);
    } else if (r.status === "actual") {
      y = yOf(kg(r.actual)!);
      lines.push(
        <div key="a" className="mt-0.5">
          <TipRow label="실제 시세" value={`${formatKgPrice(kg(r.actual))}원/kg`} strong />
        </div>,
        <div key="av" className="text-white/80">
          거래량 {r.volumeKg == null ? "정보 없음" : `${r.volumeKg.toLocaleString("ko-KR")}kg`}
        </div>,
      );
    } else {
      y = yOf(kg(r.median)!);
      if (r.p50) lines.push(<TipRow key="h" label="상한" value={`${formatKgPrice(kg(r.p50[1]))}원/kg`} />);
      lines.push(<TipRow key="m" label="예상 시세" value={`${formatKgPrice(kg(r.median))}원/kg`} strong />);
      if (r.p50) lines.push(<TipRow key="l" label="하한" value={`${formatKgPrice(kg(r.p50[0]))}원/kg`} />);
      else lines.push(<div key="nr" className="text-white/75">범위 정보 없음</div>);
    }
    if (t) lines.push(<div key="t" className="mt-0.5 font-bold text-[#F5D565]">전환점 · {t.type ? TURNING_LABEL[t.type] : "유형 미제공"}</div>);
    if (r.date === recommendedDate) lines.push(<div key="r" className="mt-0.5 font-bold text-[#A6F0CB]">추천일</div>);
    // 좁은 폭에서도 "2,992.7원/kg"가 숫자·단위 사이에서 줄바꿈되지 않도록 행은 nowrap, 폭은 차트 안에서 최대 200
    const bw = Math.max(150, Math.min(200, width - 4));
    const left = clamp(x - bw / 2, 2, width - bw - 2);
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
  let lastLabelX = -Infinity;

  return (
    <div>
      <div className="flex min-h-8 items-center justify-between">
        <span className="rounded-full bg-[#F0F9F0] px-2 py-0.5 text-meta font-bold text-[#1F5C1F]">
          {rows[visLo] && rows[visHi] ? `${md(rows[visLo]!.date)} ~ ${md(rows[visHi]!.date)}` : ""}
        </span>
        {!isDefault ? (
          <button type="button" onClick={resetView} className="inline-flex min-h-9 items-center gap-1 rounded-full border border-[#DEE2E6] bg-white px-2.5 text-meta font-bold text-[#495057]">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            전체 보기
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
        aria-label="가격 예측 차트. 좌우 화살표로 날짜 이동, Enter로 선택, 더하기·빼기로 확대·축소"
      >
        <svg width={width} height={H} className="block" aria-hidden>
          <defs>
            <clipPath id="pc-clip">
              <rect x={PAD.left} y={0} width={plotW} height={H} />
            </clipPath>
          </defs>
          {yTicks.map((v, k) => (
            <g key={k}>
              <line x1={PAD.left} x2={PAD.left + plotW} y1={yOf(v)} y2={yOf(v)} stroke="#F1F3F5" />
              <text x={PAD.left - 6} y={yOf(v) + 4} textAnchor="end" fontSize={10} fill="#ADB5BD">
                {formatKgPrice(v)}
              </text>
            </g>
          ))}
          <text x={4} y={12} fontSize={10} fill="#868E96">원/kg</text>

          <g clipPath="url(#pc-clip)">
            {visible.map(({ r, i }) =>
              r.status === "closed" ? (
                <rect key={`c-${i}`} x={xOf(i) - plotW / denom / 2} y={PAD.top} width={plotW / denom} height={plotH} fill={CLOSED_FILL} />
              ) : null,
            )}
            {visible.map(({ r, i }) =>
              !r.future && r.volumeKg != null ? (
                <rect key={`v-${i}`} x={xOf(i) - barW / 2} y={PAD.top + plotH - volH(r.volumeKg)} width={barW} height={volH(r.volumeKg)} rx={1.5} fill={VOL_FILL} />
              ) : null,
            )}
            {selIdx != null ? <line x1={xOf(selIdx)} x2={xOf(selIdx)} y1={PAD.top} y2={PAD.top + plotH} stroke="#2E9E6B" strokeOpacity={0.35} strokeWidth={6} /> : null}
            {showBoundary ? <line x1={boundaryX!} x2={boundaryX!} y1={PAD.top - 6} y2={PAD.top + plotH} stroke="#94A3B8" strokeDasharray="3 3" /> : null}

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

            {/* 전환점: 모든 제공 전환점에 보조 마커, 텍스트는 날짜순 앞 4개 */}
            {turning.map((t) => {
              const i = idxOf.get(t.date);
              const r = i != null ? rows[i] : undefined;
              if (i == null || !r || r.median == null) return null;
              const cx = xOf(i);
              const cy = yOf(kg(r.median)!);
              const showLabel = t.labeled && cx - lastLabelX > 34;
              if (showLabel) lastLabelX = cx;
              return (
                <g key={`t-${t.date}`}>
                  <circle cx={cx} cy={cy} r={4} fill={TURN} stroke="#fff" strokeWidth={1.5} />
                  {showLabel ? (
                    <text x={cx} y={cy - 9} textAnchor="middle" fontSize={10} fontWeight={800} fill="#8A6D0B">
                      {t.type ? TURNING_LABEL[t.type] : "전환"}
                    </text>
                  ) : null}
                </g>
              );
            })}
            {recIdx != null && rows[recIdx]?.median != null ? (
              <g>
                <rect x={xOf(recIdx) - 5} y={yOf(kg(rows[recIdx]!.median)!) - 5} width={10} height={10} transform={`rotate(45 ${xOf(recIdx)} ${yOf(kg(rows[recIdx]!.median)!)})`} fill={REC} stroke="#fff" strokeWidth={1.5} />
              </g>
            ) : null}
          </g>

          {showBoundary ? (
            <g fontSize={10} fontWeight={700}>
              {lastActualIdx >= 0 && inPlot(lastActualIdx) ? (
                <text x={boundaryX! - 4} y={PAD.top - 12} textAnchor="end" fill="#868E96">
                  마지막 실제 {md(rows[lastActualIdx]!.date)}
                </text>
              ) : null}
              <text x={boundaryX! + 4} y={PAD.top - 12} textAnchor="start" fill={PRED}>
                예측 시작 {md(rows[firstPredIdx]!.date)}
              </text>
            </g>
          ) : null}

          {minF && maxF && minF.i !== maxF.i && inPlot(minF.i) ? (
            <Callout x={xOf(minF.i)} y={yOf(kg(minF.r.median)!) + 16} text={formatKgPrice(kg(minF.r.median))} color={DOWN} minX={PAD.left} maxX={PAD.left + plotW} />
          ) : null}
          {maxF && inPlot(maxF.i) ? (
            <Callout x={xOf(maxF.i)} y={yOf(kg(maxF.r.median)!) - 16} text={formatKgPrice(kg(maxF.r.median))} color={UP} minX={PAD.left} maxX={PAD.left + plotW} />
          ) : null}

          {xTicks.map((i) => (
            <text key={`x-${i}`} x={clamp(xOf(i), PAD.left + 10, PAD.left + plotW - 10)} y={H - 8} textAnchor="middle" fontSize={10.5} fill="#ADB5BD">
              {md(rows[i]!.date)}
            </text>
          ))}
        </svg>
        {tip ? (
          <span
            className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 rounded-full border-2 border-white bg-[#111827]"
            style={{ left: xOf(tip.i), top: PAD.top + plotH + 2 }}
          />
        ) : null}
        {tipNode}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2">
        <Legend kind="solid" color={ACTUAL} label="실제 시세" />
        <Legend kind="dash" color={PRED} label="예상 시세" />
        <Legend kind="bar" color={BAND_FILL} label="예측 범위" />
        <Legend kind="bar" color={VOL_FILL} label="거래량(과거)" />
        <Legend kind="bar" color={CLOSED_FILL} label="휴장" />
        {turning.length ? <Legend kind="dot" color={TURN} label="전환점" /> : null}
        {recommendedDate ? <Legend kind="diamond" color={REC} label="추천일" /> : null}
      </div>
      <p className="mt-1.5 text-meta leading-snug text-[#6C757D]">예측 범위는 AI가 추정한 50% 가격 구간(하한~상한)이에요. 가격은 원/kg 기준이며 실제 가격과 다를 수 있어요.</p>
    </div>
  );
}

function TipRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={"mt-0.5 flex items-baseline justify-between gap-2 whitespace-nowrap tabular-nums" + (strong ? " font-bold" : "")}>
      <span className="text-white/85">{label}</span>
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

function Callout({ x, y, text, color, minX, maxX }: { x: number; y: number; text: string; color: string; minX: number; maxX: number }) {
  const w = text.length * 6.4 + 12;
  const cx = clamp(x, minX + w / 2, maxX - w / 2);
  return (
    <g style={{ pointerEvents: "none" }}>
      <rect x={cx - w / 2} y={y - 8.5} width={w} height={17} rx={5} fill="#fff" stroke={color} strokeWidth={1} />
      <text x={cx} y={y + 4} textAnchor="middle" fontSize={10} fontWeight={800} fill={color}>
        {text}
      </text>
    </g>
  );
}

export const PredictionChart = memo(PredictionChartBase);
