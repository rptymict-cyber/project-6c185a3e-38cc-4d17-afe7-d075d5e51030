import { CloudSun } from "lucide-react";
import type { WeatherLookup } from "../data/repository";
import { md, mdDow } from "../data/dates";

const v = (n: number | null | undefined, unit: string) => (n == null ? "—" : `${n}${unit}`);

/** 도매시장 지역 날씨 한 줄 (농장·산지·현재 위치 날씨 아님). 날짜·관측/예보·출처는 한 번만 */
export function MarketWeatherLine({ weather, date }: { weather: WeatherLookup; date: string }) {
  const { day, base } = weather;
  return (
    <div className="text-meta leading-snug text-[#495057]">
      {day.is_forecast ? (
        <div>
          {mdDow(date)} 예보 · {day.weather_description ?? "—"} · 최고 {v(day.temp_max_c, "°")} / 최저 {v(day.temp_min_c, "°")} · 강수확률 {v(day.precipitation_prob_pct, "%")}
        </div>
      ) : (
        <div>
          {mdDow(date)} 관측 · 최고 {v(day.temp_max_c, "°")} / 최저 {v(day.temp_min_c, "°")} · 강수량 {v(day.precipitation_mm, "mm")}
        </div>
      )}
      <div className="text-[#6C757D]">기상청 · {md(base.weather_base_date)} 기준</div>
    </div>
  );
}

/** 시장 날씨: 선택한 도매시장 지역의 날씨 정보 (AI 가격의 직접 원인 설명이 아님) */
export function MarketWeatherCard(props: { weather: WeatherLookup | null; date: string | null; marketName: string | null }) {
  const name = props.marketName ?? "도매시장";
  return (
    <section aria-label={`${name} 날씨`} className="rounded-2xl border border-[#E9ECEF] bg-white p-3.5">
      <div className="mb-1.5 flex items-center gap-1.5 text-body font-bold text-foreground">
        <CloudSun className="h-4 w-4 text-[#868E96]" aria-hidden />
        {name} 날씨
      </div>
      {!props.date ? (
        <p className="text-meta text-[#6C757D]">선택한 날짜가 없어요.</p>
      ) : props.weather ? (
        <MarketWeatherLine weather={props.weather} date={props.date} />
      ) : (
        <p className="text-meta text-[#6C757D]">{mdDow(props.date)} 날씨 정보가 없어요</p>
      )}
    </section>
  );
}
