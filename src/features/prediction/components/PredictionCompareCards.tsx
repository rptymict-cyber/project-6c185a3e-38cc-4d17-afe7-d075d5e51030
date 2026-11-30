import { Calendar, ChevronDown, Store } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CompareView } from "../data/screen";
import type { PredictionRepository } from "../data/repository";
import { formatKgPrice, formatSigned, formatWon, pricePerKg, totalAmount } from "../data/calc";
import { md, mdDow } from "../data/dates";
import { MarketWeatherLine } from "./MarketWeatherCard";
import { InlineBadge } from "./shared";

/** 출하/매입 비교 — 상단 기간과 별개로 각 시장의 30일 예측 사용 */
export function PredictionCompareCards({
  isFarmer,
  compare,
  unitKg,
  quantityKg,
  today,
  publishedDate,
  repo,
  onPickDate,
  onPickMarket,
}: {
  isFarmer: boolean;
  compare: CompareView;
  unitKg: number | null;
  quantityKg: number | null;
  today: string;
  publishedDate: string | null;
  repo: PredictionRepository;
  onPickDate: () => void;
  onPickMarket: () => void;
}) {
  const title = isFarmer ? "출하 시점 비교" : "매입 시점 비교";
  const totalLabel = isFarmer ? "예상 판매금액" : "예상 매입액";
  const { markets, dates, ranked, availability } = compare;
  const byId = new Map(markets.map((m) => [m.market.market_id, m]));
  const allowedCount = availability.allowed.length;

  return (
    <section aria-label={title}>
      <div className="mb-1 flex flex-wrap items-end justify-between gap-x-2">
        <h2 className="whitespace-nowrap text-title font-bold text-foreground">{title}</h2>
        <span className="whitespace-nowrap text-meta text-[#868E96]">30일 예측 기준 · 오늘 {md(today)}</span>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2">
        <PickerButton
          icon={<Calendar className="h-3.5 w-3.5" aria-hidden />}
          label="비교 날짜"
          value={dates.length ? dates.map(md).join(" · ") : "선택 불가"}
          onClick={onPickDate}
          disabled={allowedCount === 0}
        />
        <PickerButton
          icon={<Store className="h-3.5 w-3.5" aria-hidden />}
          label="비교 도매시장"
          value={markets.map((m) => m.market.market_name).join(", ") || "—"}
          onClick={onPickMarket}
        />
      </div>

      {/* 시장별 최근 거래일 기준 금액 */}
      <ul className="mt-2 space-y-1 rounded-xl bg-[#F8F9FA] px-3 py-2 text-meta text-[#495057]">
        {markets.map((m) => (
          <li key={m.market.market_id} className="flex flex-wrap justify-between gap-x-2">
            <span>
              {m.market.market_name} · {m.latest ? `최근 거래일(${md(m.latest.trade_date)}) 기준` : "최근 거래일 기준"}
            </span>
            <span className="font-bold tabular-nums">
              {m.latest ? formatWon(totalAmount(m.latest.actual_avg_price, quantityKg, unitKg)) : "—"}
            </span>
          </li>
        ))}
      </ul>

      {allowedCount === 0 ? (
        <p className="mt-2 rounded-xl border border-[#E9ECEF] bg-white px-3 py-3 text-caption text-[#495057]">
          {markets.every((m) => !m.prediction) ? "예측 정보를 준비하고 있어요. 비교할 수 있는 날짜가 없어요." : "오늘 이후 비교할 수 있는 예측 날짜가 없어요."}
        </p>
      ) : allowedCount < 2 ? (
        <p className="mt-2 rounded-xl border border-[#FFE3BF] bg-[#FFF9F0] px-3 py-2.5 text-caption text-[#B35C00]">
          선택 가능한 날짜가 {allowedCount}일뿐이라 두 날짜를 비교할 수 없어요.
        </p>
      ) : null}

      {ranked.diff != null ? (
        <div
          className="mt-2 flex items-center justify-between gap-2 rounded-2xl px-4 py-3 text-white"
          style={{ background: "linear-gradient(135deg,#2E9E6B 0%,#1F7A50 100%)" }}
        >
          <div className="min-w-0 text-caption font-bold leading-snug">
            높은 금액과 낮은 금액의 {totalLabel} 차이
            <div className="text-meta font-medium opacity-90">
              {isFarmer ? "출하량" : "매입량"} {quantityKg != null ? `${formatKgPrice(quantityKg)}kg` : "—"} 기준
            </div>
          </div>
          <span className="shrink-0 text-subtitle font-black tabular-nums">{formatWon(ranked.diff)}</span>
        </div>
      ) : null}

      {compare.baseDatesDiffer ? (
        <p className="mt-2 text-meta font-semibold text-[#B35C00]">시장별 예측 기준일이 달라요. 기준일이 달라 비교에 유의하세요.</p>
      ) : null}

      <ul className="mt-2 space-y-2">
        {ranked.cells.map((c) => {
          const m = byId.get(c.marketId)!;
          const base = m.latest ? totalAmount(m.latest.actual_avg_price, quantityKg, unitKg) : null;
          const vsBase = c.total != null && base != null ? c.total - base : null;
          const weather = repo.getWeather(c.marketId, c.date, publishedDate);
          return (
            <li
              key={`${c.date}-${c.marketId}`}
              className={cn("rounded-2xl border bg-white p-3", c.best ? "border-2 border-[#2E9E6B] bg-[#EAF7F0]" : "border-[#E9ECEF]")}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-caption font-bold text-foreground">
                    {mdDow(c.date)} · {m.market.market_name}
                  </div>
                  <div className="mt-0.5 text-meta text-[#6C757D]">
                    {c.state === "ok" ? `${formatKgPrice(pricePerKg(c.median, unitKg))}원/kg` : c.state === "closed" ? "휴장" : c.state === "noForecast" ? "예측 정보 없음" : "30일 예측 준비 중"}
                    {m.prediction ? ` · 예측 기준일 ${md(m.prediction.prediction_base_date)}` : ""}
                  </div>
                </div>
                {c.best ? (
                  <InlineBadge tone="green">비교 중 유리</InlineBadge>
                ) : c.rank != null ? (
                  <InlineBadge>{c.rank}위</InlineBadge>
                ) : null}
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="text-meta text-[#495057]">{totalLabel}</span>
                <span className="text-body-lg font-black tabular-nums text-foreground">{formatWon(c.total)}</span>
              </div>
              <div className="mt-0.5 text-right text-meta tabular-nums text-[#868E96]">
                최근 거래일 기준 대비 {vsBase != null ? `${formatSigned(vsBase, 0)}원` : "—"}
              </div>
              <div className="mt-2 rounded-xl bg-[#F8F9FA] px-3 py-2">
                <MarketWeatherLine weather={weather} date={c.date} region={m.market.region_name} />
              </div>
              {compare.baseDatesDiffer && m.prediction ? (
                <p className="mt-1 text-meta text-[#B35C00]">기준일 {md(m.prediction.prediction_base_date)} · 기준일이 달라 비교에 유의하세요</p>
              ) : null}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-meta text-[#868E96]">비교 중 유리는 선택한 조합 사이의 비교 결과이며 AI 추천일과는 다른 의미예요.</p>
    </section>
  );
}

function PickerButton({ icon, label, value, onClick, disabled }: { icon: React.ReactNode; label: string; value: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex min-h-16 flex-col items-start gap-1 rounded-[12px] border border-[#E9ECEF] bg-white px-3 py-2.5 text-left active:bg-[#F8F9FA] disabled:opacity-50"
    >
      <span className="flex items-center gap-1 text-meta font-semibold text-[#868E96]">
        {icon}
        <span className="truncate">{label}</span>
      </span>
      <span className="flex w-full items-center justify-between gap-1 text-body font-bold text-foreground">
        <span className="min-w-0 break-keep">{value}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-[#868E96]" aria-hidden />
      </span>
    </button>
  );
}
