import { FileText, LineChart, Sparkles } from "lucide-react";
import type { RecommendationState } from "../data/calc";
import { formatKgPrice, formatWon, pricePerKg, totalAmount } from "../data/calc";
import { korMonthDay, dowOf } from "../data/dates";
import type { Horizon, UiViewpoint } from "../data/contract";

/**
 * AI 출하·매입 추천 메인 카드.
 * 틸다 recommendation(prediction_id + 관점)만 표시하고 앱에서 날짜·추천 문장을 새로 만들지 않는다.
 * 지난 추천일도 같은 구성을 유지하고 "지난 추천일" 배지로만 구분한다.
 * 색: #208351 → #176B43 (흰 글자 대비 4.7:1 이상), 반투명 글자 사용 안 함.
 */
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
      className="relative overflow-hidden rounded-3xl px-5 pb-4 pt-5 text-white shadow-[0_6px_16px_-10px_rgba(23,107,67,0.5)]"
      style={{ background: "linear-gradient(150deg, #208351 0%, #176B43 100%)" }}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-full bg-[#145A3A] px-2.5 py-1 text-meta font-bold">
          <Sparkles className="h-3 w-3" aria-hidden />
          {title} · {horizon}일 예측
        </span>
        {past ? <span className="rounded-full bg-white px-2 py-1 text-meta font-bold text-[#176B43]">지난 추천일</span> : null}
      </div>

      {state.kind === "none" ? (
        <>
          <p className="mt-4 text-body-lg font-extrabold">추천 정보를 준비하고 있어요</p>
          <p className="mt-2 text-caption text-white">이 예측의 {isFarmer ? "출하" : "매입"} 추천이 아직 공개되지 않았어요.</p>
        </>
      ) : (
        <>
          {state.kind === "noDate" ? (
            <p className="mt-4 text-body-lg font-extrabold">추천일 없음</p>
          ) : (
            <div className="mt-3 flex flex-wrap items-end gap-x-2">
              <span className="tabular-nums leading-none" style={{ fontSize: "34px", fontWeight: 900, letterSpacing: "-0.02em" }}>
                {korMonthDay(state.date)}
              </span>
              <span className="pb-1 text-body font-bold text-white">({dowOf(state.date)})</span>
            </div>
          )}
          <p className="mt-3 break-keep text-caption font-semibold leading-relaxed text-white">{summary || "제공된 추천 요약이 없어요"}</p>
        </>
      )}

      {state.kind === "ok" ? (
        <>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="min-w-0 rounded-xl border border-white/25 bg-[#145A3A] px-2.5 py-2">
              <div className="text-meta font-semibold text-white">추천일 예상가</div>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-0.5 tabular-nums">
                <span className="whitespace-nowrap text-[17px] font-black leading-tight">{formatKgPrice(pricePerKg(state.median, unitKg))}</span>
                <span className="whitespace-nowrap text-meta font-bold">원/kg</span>
              </div>
            </div>
            <div className="min-w-0 rounded-xl border border-white/25 bg-[#145A3A] px-2.5 py-2">
              <div className="text-meta font-semibold text-white">{amountLabel}</div>
              <div className="mt-1 whitespace-nowrap text-[17px] font-black leading-tight tabular-nums">{formatWon(totalAmount(state.median, quantityKg, unitKg))}</div>
              <div className="text-meta text-white">{quantityKg != null ? `${formatKgPrice(quantityKg)}kg 기준` : "수량 입력 필요"}</div>
            </div>
          </div>
          <p className="mt-2 text-meta text-white">예상 금액은 물류비·수수료·보관비를 반영하지 않아요</p>
        </>
      ) : state.kind === "noPrice" ? (
        <p className="mt-3 rounded-xl bg-[#145A3A] px-3 py-2 text-meta font-semibold">추천일 가격 정보 없음</p>
      ) : null}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onOpenRationale}
          disabled={!hasContent}
          className="flex h-11 items-center justify-center gap-1 rounded-xl bg-white text-caption font-bold text-[#176B43] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:bg-[#145A3A] disabled:text-white"
        >
          <FileText className="h-4 w-4" aria-hidden />
          {hasContent ? "추천 근거 보기" : "추천 근거 준비 중"}
        </button>
        <button
          type="button"
          onClick={onOpenMarket}
          className="flex h-11 items-center justify-center gap-1 rounded-xl border-2 border-white text-caption font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <LineChart className="h-4 w-4" aria-hidden />
          최근 시세 보기
        </button>
      </div>
    </section>
  );
}
