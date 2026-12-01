import { FileText, History, LineChart, Sparkles } from "lucide-react";
import type { RecommendationState } from "../data/calc";
import { formatKgPrice, formatWon, pricePerKg, totalAmount } from "../data/calc";
import { korMonthDay, dowOf } from "../data/dates";
import type { Horizon, UiViewpoint } from "../data/contract";

/**
 * 틸다 recommendation(prediction_id + 관점)만 표시. 앱에서 최고/최저일·추천 문장을 새로 만들지 않는다.
 * - 오늘/미래 추천일: 현재 추천 (브랜드 진녹색 #1F7A50 계열 + 흰 글자)
 * - 지난 추천일: 이전 예측의 추천 이력 (흰 배경 + 진한 글자 + 녹색 제목/테두리), 원문은 "추천 내용 보기"에서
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
  const action = isFarmer ? "출하" : "매입";
  const title = `AI ${action} 추천`;
  const amountLabel = isFarmer ? "예상 판매금액" : "예상 매입액";
  const past = (state.kind === "ok" || state.kind === "noPrice") && state.past;

  if (past) {
    return (
      <section aria-label={`이전 예측의 ${action} 추천`} className="rounded-3xl border border-[#9BCDB2] bg-white px-5 pb-4 pt-4">
        <div className="flex items-center gap-1.5 text-caption font-bold text-[#1F7A50]">
          <History className="h-4 w-4" aria-hidden />
          이전 예측의 {action} 추천
        </div>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-subtitle font-black tabular-nums text-[#212529]">
            {korMonthDay(state.date)} ({dowOf(state.date)})
          </span>
          {state.kind === "ok" ? (
            <span className="text-body font-bold tabular-nums text-[#343A40]">예상가 {formatKgPrice(pricePerKg(state.median, unitKg))}원/kg</span>
          ) : (
            <span className="text-body font-semibold text-[#495057]">추천일 가격 정보 없음</span>
          )}
        </div>
        <p className="mt-1.5 text-meta font-semibold text-[#495057]">추천일이 지났어요</p>
        <Actions hasContent={hasContent} onOpenRationale={onOpenRationale} onOpenMarket={onOpenMarket} tone="light" />
      </section>
    );
  }

  const summary = state.kind === "none" ? null : state.summary.trim();

  return (
    <section
      aria-label={title}
      className="relative overflow-hidden rounded-3xl px-5 pb-4 pt-5 text-white shadow-[0_8px_20px_-12px_rgba(20,90,58,0.45)]"
      style={{ background: "linear-gradient(145deg, #1F7A50 0%, #176642 60%, #145A3A 100%)" }}
    >
      <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-meta font-bold">
        <Sparkles className="h-3 w-3" aria-hidden />
        {title} · {horizon}일 예측
      </span>

      {state.kind === "none" ? (
        <>
          <p className="mt-4 text-body-lg font-extrabold">추천 정보를 준비하고 있어요</p>
          <p className="mt-2 text-caption text-white">이 예측의 {action} 추천이 아직 공개되지 않았어요.</p>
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
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="min-w-0 rounded-xl bg-black/15 px-2.5 py-2">
            <div className="text-meta font-semibold text-white">추천일 예상가</div>
            <div className="mt-1 truncate text-body-lg font-black tabular-nums">{formatKgPrice(pricePerKg(state.median, unitKg))}원/kg</div>
          </div>
          <div className="min-w-0 rounded-xl bg-black/15 px-2.5 py-2">
            <div className="text-meta font-semibold text-white">{amountLabel}</div>
            <div className="mt-1 truncate text-body-lg font-black tabular-nums">{formatWon(totalAmount(state.median, quantityKg, unitKg))}</div>
            <div className="truncate text-meta text-white">{quantityKg != null ? `${formatKgPrice(quantityKg)}kg 기준` : "수량 입력 필요"}</div>
          </div>
        </div>
      ) : state.kind === "noPrice" ? (
        <p className="mt-3 rounded-xl bg-black/15 px-3 py-2 text-meta font-semibold">추천일 가격 정보 없음</p>
      ) : null}

      <Actions hasContent={hasContent} onOpenRationale={onOpenRationale} onOpenMarket={onOpenMarket} tone="dark" />
    </section>
  );
}

function Actions({
  hasContent,
  onOpenRationale,
  onOpenMarket,
  tone,
}: {
  hasContent: boolean;
  onOpenRationale: () => void;
  onOpenMarket: () => void;
  tone: "dark" | "light";
}) {
  const dark = tone === "dark";
  return (
    <div className="mt-3 grid grid-cols-2 gap-2">
      <button
        type="button"
        onClick={onOpenRationale}
        disabled={!hasContent}
        className={
          dark
            ? "flex h-11 items-center justify-center gap-1 rounded-xl bg-white text-caption font-bold text-[#1F7A50] disabled:bg-white/25 disabled:text-white"
            : "flex h-11 items-center justify-center gap-1 rounded-xl border border-[#1F7A50] bg-white text-caption font-bold text-[#1F7A50] disabled:border-[#DEE2E6] disabled:text-[#6C757D]"
        }
      >
        <FileText className="h-4 w-4" aria-hidden />
        {hasContent ? "추천 내용 보기" : "추천 내용 준비 중"}
      </button>
      <button
        type="button"
        onClick={onOpenMarket}
        className={
          dark
            ? "flex h-11 items-center justify-center gap-1 rounded-xl border border-white/60 text-caption font-bold text-white"
            : "flex h-11 items-center justify-center gap-1 rounded-xl border border-[#DEE2E6] bg-white text-caption font-bold text-[#343A40]"
        }
      >
        <LineChart className="h-4 w-4" aria-hidden />
        최근 시세 보기
      </button>
    </div>
  );
}
