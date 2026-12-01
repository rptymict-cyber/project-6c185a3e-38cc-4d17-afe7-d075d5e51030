import type { RecommendationState } from "../data/calc";
import { formatKgPrice, formatWon, pricePerKg, totalAmount } from "../data/calc";
import { korMonthDay, dowOf } from "../data/dates";
import type { Horizon, UiViewpoint } from "../data/contract";

/**
 * AI 출하·매입 추천 메인 카드.
 * 틸다 recommendation(prediction_id + 관점)만 표시하고 앱에서 날짜·추천 문장을 새로 만들지 않는다.
 * 지난 추천일도 같은 구성을 유지하고 "지난 추천일" 배지로만 구분한다.
 * 색: 단색 브랜드 초록(primary-hover #2E7A2E, 흰 글자 5.3:1), 가격 상자 #3B843B(4.6:1). 반투명 글자 사용 안 함.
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
      className="relative overflow-hidden rounded-2xl bg-primary-hover p-5 text-white"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="min-w-0 break-keep text-meta font-bold leading-normal">
          {title} · {horizon}일 예측
        </span>
        {past ? <span className="inline-flex h-6 shrink-0 items-center rounded border border-white px-2 text-meta font-bold leading-none">지난 추천일</span> : null}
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
          {/* 금액이 길어지면 글자를 줄이지 않고 두 줄로 내려 배치 */}
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-3 rounded-xl bg-[#3B843B] px-4 py-3">
            <div className="min-w-0 flex-1 basis-auto">
              <div className="text-meta font-semibold text-white">추천일 예상가</div>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-0.5 tabular-nums">
                <span className="whitespace-nowrap text-[17px] font-black leading-tight">{formatKgPrice(pricePerKg(state.median, unitKg))}</span>
                <span className="whitespace-nowrap text-meta font-bold">원/kg</span>
              </div>
            </div>
            <div className="min-w-0 flex-1 basis-auto">
              <div className="text-meta font-semibold text-white">{amountLabel}</div>
              <div className="mt-1 whitespace-nowrap text-[17px] font-black leading-tight tabular-nums">{formatWon(totalAmount(state.median, quantityKg, unitKg))}</div>
              <div className="break-keep text-meta text-white">{quantityKg != null ? `${formatKgPrice(quantityKg)}kg 기준` : "수량 입력 필요"}</div>
            </div>
          </div>
        </>
      ) : state.kind === "noPrice" ? (
        <p className="mt-4 rounded-xl bg-[#3B843B] px-4 py-3 text-meta font-semibold">추천일 가격 정보 없음</p>
      ) : null}

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onOpenRationale}
          disabled={!hasContent}
          className="flex h-12 items-center justify-center rounded-xl bg-white px-2 text-caption font-bold text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:border disabled:border-white disabled:bg-[#3B843B] disabled:text-white"
        >
          {hasContent ? "추천 근거 보기" : "추천 근거 준비 중"}
        </button>
        <button
          type="button"
          onClick={onOpenMarket}
          className="flex h-12 items-center justify-center rounded-xl border border-white px-2 text-caption font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          최근 시세 보기
        </button>
      </div>
      {/* 비용 안내는 카드 하단에 한 번만 (순이익·확정 수익으로 읽히지 않게) */}
      {state.kind === "ok" ? <p className="mt-3 break-keep text-meta text-white">물류비·수수료·보관비를 제외한 예상 금액이에요.</p> : null}
    </section>
  );
}
