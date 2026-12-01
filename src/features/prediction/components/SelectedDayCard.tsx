import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ActualPriceRow } from "../data/contract";
import type { DayState } from "../data/calc";
import { formatKgPrice, formatPct, formatSigned, formatWon, pricePerKg, totalAmount, changePct } from "../data/calc";
import { korMonthDay } from "../data/dates";
import { InlineBadge } from "./shared";

/**
 * 차트 아래 선택일 정보. 차트에서 고른 날짜의 예상가이며 추천 카드의 날짜·문구·마커를 덮어쓰지 않는다.
 * 추천일을 고른 경우에만 추천 배지(지난 추천이면 "지난 추천일")와 옅은 초록 면으로 구분한다.
 */
export function SelectedDayCard({
  date,
  day,
  isRecommended,
  recommendationPast,
  isFarmer,
  unitKg,
  quantityKg,
  reflected,
  reflectedDate,
  onOpenRange,
}: {
  date: string | null;
  day: DayState;
  isRecommended: boolean;
  recommendationPast: boolean;
  isFarmer: boolean;
  unitKg: number | null;
  quantityKg: number | null;
  reflected: ActualPriceRow | null;
  reflectedDate: string | null;
  onOpenRange: () => void;
}) {
  const median = day.kind === "forecast" ? day.median : null;
  const kg = pricePerKg(median, unitKg);
  const refKg = pricePerKg(reflected?.actual_avg_price, unitKg);
  const diffKg = kg != null && refKg != null ? kg - refKg : null;
  const diffTone = diffKg == null || diffKg === 0 ? "text-foreground" : diffKg > 0 ? "text-[#C92A2A]" : "text-[#1864AB]";

  return (
    <section
      aria-label="선택일 정보"
      aria-live="polite"
      className={cn("mt-4 rounded-2xl border p-4", isRecommended ? "border-[#CFE7CF] bg-primary-tint" : "border-[#E3E8E5] bg-white")}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
        <span className="whitespace-nowrap text-body font-bold text-foreground">{date ? `${korMonthDay(date)} 예상가` : "선택일 예상가"}</span>
        {isRecommended ? <InlineBadge tone="green">{recommendationPast ? "지난 추천일" : "추천일"}</InlineBadge> : null}
      </div>

      {day.kind === "forecast" ? (
        <>
          <div className="mt-2 text-meta text-[#495057]">
            {isFarmer ? "예상 판매금액" : "예상 매입액"} · {quantityKg != null ? `${formatKgPrice(quantityKg)}kg 기준` : "수량 입력 필요"}
          </div>
          <div className={cn("mt-0.5 break-all text-subtitle font-black tabular-nums", isRecommended ? "text-primary-hover" : "text-foreground")}>
            {formatWon(totalAmount(median, quantityKg, unitKg))}
          </div>
          <div className={cn("mt-3 border-t pt-3", isRecommended ? "border-[#DCEBDC]" : "border-[#E9ECEF]")}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <span className="text-meta text-[#495057]">예상 시세</span>
              <span className="whitespace-nowrap text-body font-bold tabular-nums text-foreground">{formatKgPrice(kg)}원/kg</span>
            </div>
            {reflectedDate && reflected ? (
              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <span className="text-meta text-[#495057]">{korMonthDay(reflectedDate)} 실제 시세 대비</span>
                <span className={cn("whitespace-nowrap text-meta font-bold tabular-nums", diffTone)}>
                  {formatSigned(diffKg)}원/kg ({formatPct(changePct(median, reflected.actual_avg_price))})
                </span>
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onOpenRange}
            className="mt-4 flex h-12 w-full items-center justify-center gap-1 rounded-xl border border-primary-hover bg-white text-caption font-bold text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E9E6B]"
          >
            예측 범위 보기 <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        </>
      ) : (
        <p className="mt-2 rounded-xl bg-[#F8F9FA] px-3 py-2 text-caption font-semibold text-[#495057]">
          {day.kind === "closed"
            ? "휴장일이라 예측 가격이 없어요"
            : day.kind === "noForecast"
              ? "이 날짜의 예측 정보가 없어요"
              : "차트에서 예측 구간의 날짜를 선택해주세요"}
        </p>
      )}
    </section>
  );
}
