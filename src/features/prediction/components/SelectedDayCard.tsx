import { ChevronRight } from "lucide-react";
import type { ActualPriceRow } from "../data/contract";
import type { DayState } from "../data/calc";
import { formatKgPrice, formatPct, formatSigned, formatWon, pricePerKg, totalAmount, changePct } from "../data/calc";
import { korMonthDay } from "../data/dates";
import { InlineBadge } from "./shared";

/**
 * 차트 아래 선택일 정보. 차트에서 고른 날짜의 예상가이며 추천 카드의 날짜·문구·마커를 덮어쓰지 않는다.
 * 선택일이 추천일이고 추천 카드에 이미 가격·금액이 보이면 가격/금액은 다시 보여주지 않는다.
 */
export function SelectedDayCard({
  date,
  day,
  isRecommended,
  recommendationShowsPrice,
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
  recommendationShowsPrice: boolean;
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
  const samePriceAsRecommendation = isRecommended && recommendationShowsPrice;

  return (
    <section aria-label="선택일 정보" aria-live="polite" className="mt-3 rounded-2xl border border-[#E9ECEF] bg-white p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span className="whitespace-nowrap text-body font-bold text-foreground">{date ? `${korMonthDay(date)} 예상가` : "선택일 예상가"}</span>
          {isRecommended ? <InlineBadge tone="green">추천일</InlineBadge> : null}
        </div>
        {day.kind === "forecast" ? (
          <button type="button" onClick={onOpenRange} className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap text-meta font-bold text-[#1F7A50]">
            예측 범위 보기 <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          </button>
        ) : null}
      </div>

      {day.kind === "forecast" ? (
        samePriceAsRecommendation ? (
          <p className="mt-1 text-meta text-[#495057]">추천 카드의 예상가·금액과 같아요. 차트에서 다른 날짜를 눌러 비교해보세요.</p>
        ) : (
          <>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <div className="text-meta text-[#6C757D]">예상 시세</div>
                <div className="truncate text-subtitle font-black tabular-nums text-foreground">{formatKgPrice(kg)}원/kg</div>
              </div>
              <div className="min-w-0">
                <div className="text-meta text-[#6C757D]">{isFarmer ? "예상 판매금액" : "예상 매입액"}</div>
                <div className="truncate text-subtitle font-black tabular-nums text-foreground">{formatWon(totalAmount(median, quantityKg, unitKg))}</div>
              </div>
            </div>
            {reflectedDate && reflected ? (
              <p className="mt-2 text-meta leading-snug text-[#495057]">
                {korMonthDay(reflectedDate)} 실제 시세 대비 {formatSigned(diffKg)}원/kg ({formatPct(changePct(median, reflected.actual_avg_price))})
              </p>
            ) : null}
          </>
        )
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
