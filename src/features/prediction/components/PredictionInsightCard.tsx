import { FileText, LineChart, Sparkles } from "lucide-react";
import type { RecommendationState } from "../data/calc";
import { formatKgPrice, formatWon, pricePerKg, totalAmount } from "../data/calc";
import { korMonthDay, dowOf } from "../data/dates";
import type { Horizon, UiViewpoint } from "../data/contract";

/** 틸다 recommendation(prediction_id + 관점)만 표시. 앱에서 최고/최저일을 다시 뽑지 않는다 */
export function PredictionInsightCard({
  viewpoint,
  state,
  horizon,
  unitKg,
  quantityKg,
  hasContent,
  onOpenRationale,
  onOpenMarket,
}: {
  viewpoint: UiViewpoint;
  state: RecommendationState;
  horizon: Horizon;
  unitKg: number | null;
  quantityKg: number | null;
  hasContent: boolean;
  onOpenRationale: () => void;
  onOpenMarket: () => void;
}) {
  const isFarmer = viewpoint === "farmer";
  const title = isFarmer ? "AI 출하 추천" : "AI 매입 추천";
  const amountLabel = isFarmer ? "예상 판매금액" : "예상 매입액";
  const past = (state.kind === "ok" || state.kind === "noPrice") && state.past;

  const summary = state.kind === "none" ? null : state.summary.trim();

  return (
    <section
      aria-label={title}
      className="relative overflow-hidden rounded-3xl px-5 pb-4 pt-5 text-white shadow-[0_16px_40px_-16px_rgba(46,158,107,0.55)]"
      style={{
        background: past
          ? "linear-gradient(145deg, #6C8F7C 0%, #4F6E5E 100%)"
          : "linear-gradient(145deg, #2E9E6B 0%, #1F7A50 55%, #145A3A 100%)",
      }}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-meta font-bold">
          <Sparkles className="h-3 w-3" aria-hidden />
          {title}
        </span>
        <span className="rounded-full bg-white/15 px-2 py-1 text-meta font-semibold">선택한 {horizon}일 기준</span>
        {past ? <span className="rounded-full bg-black/20 px-2 py-1 text-meta font-bold">지난 추천일</span> : null}
      </div>

      {state.kind === "none" ? (
        <p className="mt-4 text-body-lg font-extrabold">추천 정보를 준비하고 있어요</p>
      ) : state.kind === "noDate" ? (
        <p className="mt-4 text-body-lg font-extrabold">추천일 없음</p>
      ) : (
        <div className="mt-3 flex flex-wrap items-end gap-x-2">
          <span className="tabular-nums leading-none" style={{ fontSize: "34px", fontWeight: 900, letterSpacing: "-0.02em" }}>
            {korMonthDay(state.date)}
          </span>
          <span className="pb-1 text-body font-bold text-white/90">({dowOf(state.date)})</span>
        </div>
      )}

      {state.kind !== "none" ? (
        <p className="mt-3 break-keep text-caption font-semibold leading-relaxed text-white/90">
          {summary || "제공된 추천 요약이 없어요"}
        </p>
      ) : (
        <p className="mt-2 text-caption text-white/85">이 예측의 {isFarmer ? "출하" : "매입"} 추천이 아직 공개되지 않았어요.</p>
      )}

      {state.kind === "ok" ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="min-w-0 rounded-xl bg-white/12 px-2.5 py-2">
            <div className="text-meta font-semibold text-white/75">추천일 예상가</div>
            <div className="mt-1 truncate text-body-lg font-black tabular-nums">{formatKgPrice(pricePerKg(state.median, unitKg))}원</div>
            <div className="text-meta text-white/65">/ kg</div>
          </div>
          <div className="min-w-0 rounded-xl bg-white/12 px-2.5 py-2">
            <div className="text-meta font-semibold text-white/75">{amountLabel}</div>
            <div className="mt-1 truncate text-body-lg font-black tabular-nums">{formatWon(totalAmount(state.median, quantityKg, unitKg))}</div>
            <div className="truncate text-meta text-white/65">{quantityKg != null ? `${formatKgPrice(quantityKg)}kg 기준` : "수량 입력 필요"}</div>
          </div>
        </div>
      ) : state.kind === "noPrice" ? (
        <p className="mt-3 rounded-xl bg-white/12 px-3 py-2 text-meta font-semibold">추천일 가격 정보 없음</p>
      ) : null}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onOpenRationale}
          disabled={!hasContent}
          className="flex h-11 items-center justify-center gap-1 rounded-xl bg-white text-caption font-bold text-[#1F7A50] disabled:bg-white/25 disabled:text-white/80"
        >
          <FileText className="h-4 w-4" aria-hidden />
          {hasContent ? "추천 근거 보기" : "추천 근거 준비 중"}
        </button>
        <button
          type="button"
          onClick={onOpenMarket}
          className="flex h-11 items-center justify-center gap-1 rounded-xl border border-white/40 text-caption font-bold text-white"
        >
          <LineChart className="h-4 w-4" aria-hidden />
          최근 시세 보기
        </button>
      </div>

      <p className="mt-2.5 text-meta font-medium text-white/75">
        예상 시세 기준 금액이며 물류비·수수료·보관비는 반영되지 않았어요.
      </p>
    </section>
  );
}
