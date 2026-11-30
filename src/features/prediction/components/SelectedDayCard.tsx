import { ChevronRight } from "lucide-react";
import type { ActualPriceRow } from "../data/contract";
import type { DayState } from "../data/calc";
import { formatKgPrice, formatPct, formatSigned, formatWon, pricePerKg, totalAmount, changePct } from "../data/calc";
import { md, mdDow } from "../data/dates";
import { InlineBadge } from "./shared";

/** 차트에서 고른 날짜의 예상가. 추천 카드의 날짜·문구를 덮어쓰지 않는다 */
export function SelectedDayCard({
  date,
  day,
  isRecommended,
  isFarmer,
  unitKg,
  quantityKg,
  reflected,
  reflectedDate,
  latest,
  onOpenRange,
}: {
  date: string | null;
  day: DayState;
  isRecommended: boolean;
  isFarmer: boolean;
  unitKg: number | null;
  quantityKg: number | null;
  reflected: ActualPriceRow | null;
  reflectedDate: string | null;
  latest: ActualPriceRow | null;
  onOpenRange: () => void;
}) {
  const median = day.kind === "forecast" ? day.median : null;
  const kg = pricePerKg(median, unitKg);
  const refKg = pricePerKg(reflected?.actual_avg_price, unitKg);
  const diffKg = kg != null && refKg != null ? kg - refKg : null;
  const diffTotal =
    median != null && reflected?.actual_avg_price != null
      ? (totalAmount(median, quantityKg, unitKg) ?? 0) - (totalAmount(reflected.actual_avg_price, quantityKg, unitKg) ?? 0)
      : null;

  return (
    <section aria-label="선택일 예상가" aria-live="polite" className="mt-3 rounded-2xl border border-[#E9ECEF] bg-white p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span className="whitespace-nowrap text-body font-bold text-foreground">선택일 예상가</span>
          {date ? <span className="text-caption font-semibold text-[#495057]">{mdDow(date)}</span> : null}
          {isRecommended ? <InlineBadge tone="green">추천일</InlineBadge> : null}
        </div>
        {day.kind === "forecast" ? (
          <button type="button" onClick={onOpenRange} className="inline-flex min-h-9 shrink-0 items-center whitespace-nowrap text-meta font-bold text-[#1F7A50]">
            구간 자세히 <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          </button>
        ) : null}
      </div>

      {day.kind === "forecast" ? (
        <>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <div className="min-w-0">
              <div className="text-meta text-[#868E96]">예상가</div>
              <div className="truncate text-subtitle font-black tabular-nums text-foreground">{formatKgPrice(kg)}원/kg</div>
            </div>
            <div className="min-w-0">
              <div className="text-meta text-[#868E96]">{isFarmer ? "예상 판매금액" : "예상 매입액"}</div>
              <div className="truncate text-subtitle font-black tabular-nums text-foreground">
                {formatWon(totalAmount(median, quantityKg, unitKg))}
              </div>
            </div>
          </div>
          <p className="mt-2 text-meta leading-snug text-[#495057]">
            {reflectedDate && reflected ? (
              <>
                예측 반영 거래일 {md(reflectedDate)} 대비 {formatSigned(diffKg)}원/kg ({formatPct(changePct(median, reflected.actual_avg_price))})
                {diffTotal != null && quantityKg != null ? ` · 총액 ${formatSigned(diffTotal, 0)}원` : ""}
              </>
            ) : (
              "예측 반영 거래일 가격이 없어 차이를 계산하지 않아요"
            )}
          </p>
          {latest && reflectedDate && latest.trade_date !== reflectedDate ? (
            <p className="mt-0.5 text-meta text-[#868E96]">
              최신 실제가 {md(latest.trade_date)} {formatKgPrice(pricePerKg(latest.actual_avg_price, unitKg))}원/kg (별도)
            </p>
          ) : null}
        </>
      ) : (
        <p className="mt-2 rounded-xl bg-[#F8F9FA] px-3 py-2 text-caption font-semibold text-[#495057]">
          {day.kind === "closed"
            ? "휴장 — 이 날은 예측 가격이 없어요"
            : day.kind === "noForecast"
              ? "예측 정보 없음"
              : "차트에서 예측 구간의 날짜를 선택해주세요"}
        </p>
      )}
    </section>
  );
}
