import { CloudSun } from "lucide-react";
import type { WeatherLookup } from "../data/repository";
import { md, mdDow } from "../data/dates";

const v = (n: number | null | undefined, unit: string) => (n == null ? "—" : `${n}${unit}`);

/** 도매시장 소재지 기본 날씨 (농장·산지 날씨 아님). 출처: 기상청 */
export function MarketWeatherLine({
  weather,
  date,
  region,
  compact = false,
}: {
  weather: WeatherLookup | null;
  date: string;
  region: string | null;
  compact?: boolean;
}) {
  const where = `${region ?? "지역 미제공"} 시장 소재지`;
  if (!weather) {
    return (
      <p className="text-meta leading-snug text-[#6C757D]">
        {compact ? "" : `${mdDow(date)} · ${where} · `}해당 날짜의 예보가 없어요
      </p>
    );
  }
  const { day, base } = weather;
  return (
    <div className="text-meta leading-snug text-[#495057]">
      {!compact ? (
        <div className="font-semibold">
          {mdDow(date)} · {where}
        </div>
      ) : null}
      {day.is_forecast ? (
        <div>
          예보 · {day.weather_description ?? "—"} · 최고 {v(day.temp_max_c, "°")} / 최저 {v(day.temp_min_c, "°")} · 강수확률 {v(day.precipitation_prob_pct, "%")}
        </div>
      ) : (
        <div>
          관측 · 최고 {v(day.temp_max_c, "°")} / 최저 {v(day.temp_min_c, "°")} · 강수량 {v(day.precipitation_mm, "mm")}
        </div>
      )}
      <div className="text-[#868E96]">기상청 · {md(base.weather_base_date)} 수집 기준</div>
    </div>
  );
}

export function MarketWeatherCard(props: { weather: WeatherLookup | null; date: string | null; region: string | null; marketName: string | null }) {
  return (
    <section aria-label="도매시장 소재지 날씨" className="rounded-2xl border border-[#E9ECEF] bg-white p-3.5">
      <div className="mb-1.5 flex items-center gap-1.5 text-body font-bold text-foreground">
        <CloudSun className="h-4 w-4 text-[#868E96]" aria-hidden />
        {props.marketName ?? "도매시장"} 소재지 날씨
      </div>
      {props.date ? (
        <MarketWeatherLine weather={props.weather} date={props.date} region={props.region} />
      ) : (
        <p className="text-meta text-[#6C757D]">선택한 날짜가 없어요.</p>
      )}
      <p className="mt-1 text-meta text-[#ADB5BD]">출처 기상청</p>
    </section>
  );
}
