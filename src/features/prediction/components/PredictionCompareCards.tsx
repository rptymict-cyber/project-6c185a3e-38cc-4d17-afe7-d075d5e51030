import { Calendar, ChevronDown, CloudSun, Info, Store } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CompareView } from "../data/screen";
import type { PredictionRepository } from "../data/repository";
import { formatKgPrice, formatSigned, formatWon, pricePerKg, totalAmount } from "../data/calc";
import { korMonthDay, md, mdDow } from "../data/dates";
import { MarketWeatherLine } from "./MarketWeatherCard";
import { InlineBadge } from "./shared";

/** 출하/매입 비교 — 상단 기간과 별개로 각 시장의 30일 예측 사용 */
export function PredictionCompareCards({
  isFarmer,
  compare,
  unitKg,
  quantityKg,
  publishedDate,
  repo,
  onPickDate,
  onPickMarket,
}: {
  isFarmer: boolean;
  compare: CompareView;
  unitKg: number | null;
  quantityKg: number | null;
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
  // 날짜·시장별 날씨 (있는 조합만 펼쳐 보기)
  const weatherOf = new Map(ranked.cells.map((c) => [`${c.date}-${c.marketId}`, repo.getWeather(c.marketId, c.date, publishedDate)]));
  const anyWeather = [...weatherOf.values()].some(Boolean);
  // 시장별 예측 기준일이 같으면 섹션에 한 번만
  const sharedBase = !compare.baseDatesDiffer ? (markets.find((m) => m.prediction)?.prediction?.prediction_base_date ?? null) : null;

  return (
    <section aria-label={title}>
      <div className="mb-1 flex flex-wrap items-end justify-between gap-x-2">
        <h2 className="whitespace-nowrap text-title font-bold text-foreground">{title}</h2>
        <span className="whitespace-nowrap text-meta text-[#6C757D]">
          30일 예측{sharedBase ? ` · ${korMonthDay(sharedBase)} 기준` : ""}
        </span>
      </div>
      <p className="flex items-center gap-1 text-meta text-[#6C757D]">
        <Info className="h-3.5 w-3.5 shrink-0" aria-hidden />
        선택한 날짜와 시장끼리 비교한 순위예요
      </p>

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
        <p className="mt-2 rounded-xl border border-[#FFE3BF] bg-[#FFF9F0] px-3 py-2.5 text-caption text-[#9A4A00]">
          선택 가능한 날짜가 {allowedCount}일뿐이라 두 날짜를 비교할 수 없어요.
        </p>
      ) : null}

      {ranked.diff != null ? (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-2xl bg-[#1F7A50] px-4 py-3 text-white">
          <div className="min-w-0 text-caption font-bold leading-snug">
            비교 금액 차이
            <div className="text-meta font-medium text-white">{quantityKg != null ? `${formatKgPrice(quantityKg)}kg 기준` : "수량 입력 필요"}</div>
          </div>
          <span className="shrink-0 text-subtitle font-black tabular-nums">{formatWon(ranked.diff)}</span>
        </div>
      ) : null}

      {compare.baseDatesDiffer ? (
        <p className="mt-2 text-meta font-semibold text-[#9A4A00]">시장별 예측 기준일이 달라요. 기준일이 달라 비교에 유의하세요.</p>
      ) : null}

      {dates.length > 0 && ranked.cells.length > 0 && !anyWeather ? (
        <p className="mt-2 flex items-center gap-1 text-meta text-[#6C757D]">
          <CloudSun className="h-3.5 w-3.5 shrink-0" aria-hidden />
          선택한 날짜의 날씨 정보가 없어요
        </p>
      ) : null}

      <ul className="mt-2 space-y-2">
        {ranked.cells.map((c) => {
          const m = byId.get(c.marketId)!;
          const base = m.latest ? totalAmount(m.latest.actual_avg_price, quantityKg, unitKg) : null;
          const vsBase = c.total != null && base != null ? c.total - base : null;
          const weather = weatherOf.get(`${c.date}-${c.marketId}`) ?? null;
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
                  </div>
                </div>
                {c.rank != null ? <InlineBadge tone={c.best ? "green" : "grey"}>비교 {c.rank}위</InlineBadge> : null}
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="text-meta text-[#495057]">{totalLabel}</span>
                <span className="text-body-lg font-black tabular-nums text-foreground">{formatWon(c.total)}</span>
              </div>
              <div className="mt-0.5 text-right text-meta tabular-nums text-[#6C757D]">
                최근 거래일 기준 대비 {vsBase != null ? `${formatSigned(vsBase, 0)}원` : "—"}
              </div>
              {compare.baseDatesDiffer && m.prediction ? (
                <p className="mt-1 text-meta text-[#9A4A00]">예측 기준일 {md(m.prediction.prediction_base_date)} · 기준일이 달라 비교에 유의하세요</p>
              ) : null}
              {weather ? (
                <details className="group mt-2 rounded-xl bg-[#F8F9FA]">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3 text-meta font-bold text-[#495057] [&::-webkit-details-marker]:hidden">
                    <span className="flex items-center gap-1">
                      <CloudSun className="h-3.5 w-3.5" aria-hidden />
                      날씨 보기
                    </span>
                    <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden />
                  </summary>
                  <div className="px-3 pb-2.5">
                    <MarketWeatherLine weather={weather} date={c.date} />
                  </div>
                </details>
              ) : null}
            </li>
          );
        })}
      </ul>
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
      <span className="flex items-center gap-1 text-meta font-semibold text-[#6C757D]">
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
