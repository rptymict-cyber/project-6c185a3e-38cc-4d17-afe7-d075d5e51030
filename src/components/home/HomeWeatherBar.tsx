import { useEffect, useState, type ReactNode } from "react";
import { CalendarDays } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { MapPin, ChevronRight, ChevronDown, Umbrella, Droplets, AlertTriangle, CloudOff } from "lucide-react";
import { useLocation } from "@/store/location";
import { getConnectedWeather, getAlertLabel, weatherRegionLabel, WEATHER_EMPTY_MESSAGE } from "@/lib/mock/weather";
import { WeatherIllustration } from "@/components/weather/WeatherIllustration";
import { WeatherRegionSheet } from "@/components/weather/WeatherRegionSheet";
import { useWeatherRegion } from "@/store/weatherRegion";

const fmtKST = () => {
  const p = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "numeric",
    day: "numeric",
    weekday: "short",
  }).formatToParts(new Date());
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return `${g("month")}월 ${g("day")}일 (${g("weekday")})`;
};

const CARD_STYLE = {
  background: "linear-gradient(110deg, #0879ca 0%, #0968b6 52%, #07569d 100%)",
  paddingTop: 14,
  paddingBottom: 14,
  paddingLeft: 18,
  paddingRight: 16,
} as const;

export function HomeWeatherBar() {
  const navigate = useNavigate();
  const granted = useLocation((s) => s.granted);
  const regionId = useWeatherRegion((s) => s.regionId);
  const [regionOpen, setRegionOpen] = useState(false);
  const [todayLabel, setTodayLabel] = useState(fmtKST);
  // 자정이 지나거나 화면이 다시 보일 때 날짜 갱신
  useEffect(() => {
    const refresh = () => setTodayLabel(fmtKST());
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, []);

  // 실제 연동된 날씨 응답만 표시한다. 응답이 없으면 고정 값 대신 빈 상태.
  const w = getConnectedWeather(regionId, granted);
  const regionLabel = w?.region ?? weatherRegionLabel(regionId, granted);

  const datePill = (
    <span
      className="flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/30 bg-white/[0.14] px-3 text-white"
      style={{ fontSize: 15, fontWeight: 600, lineHeight: "22px", minWidth: 118 }}
      suppressHydrationWarning
    >
      <CalendarDays className="h-4 w-4 shrink-0" />
      {todayLabel}
    </span>
  );

  const regionPill = (
    <span
      role="button"
      tabIndex={0}
      aria-label="지역 변경"
      onClick={(e) => {
        e.stopPropagation();
        setRegionOpen(true);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          setRegionOpen(true);
        }
      }}
      className="relative flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/30 bg-white/[0.14] pl-3 pr-2.5 text-white transition-colors duration-150 active:bg-white/[0.24] after:absolute after:-inset-1 after:content-['']"
      style={{ fontSize: 16, fontWeight: 600, lineHeight: "22px" }}
    >
      <MapPin className="h-4 w-4 shrink-0" />
      {regionLabel}
      <ChevronDown className="h-4 w-4" />
    </span>
  );

  if (!w) {
    return (
      <>
        <section
          aria-label={`${regionLabel} 날씨`}
          className="flex w-full flex-col gap-3 overflow-hidden rounded-[20px] text-white shadow-[0_6px_16px_rgba(2,82,153,0.16)]"
          style={CARD_STYLE}
        >
          <div className="flex items-center justify-between gap-2">
            {datePill}
            {regionPill}
          </div>
          <p role="status" className="flex items-center gap-2 py-1" style={{ fontSize: 17, fontWeight: 600, lineHeight: "24px" }}>
            <CloudOff className="h-5 w-5 shrink-0" aria-hidden />
            {WEATHER_EMPTY_MESSAGE}
          </p>
        </section>
        <WeatherRegionSheet open={regionOpen} onOpenChange={setRegionOpen} />
      </>
    );
  }

  type Tone = "base" | "advisory" | "warning";
  const badges: { text: string; icon: ReactNode; tone: Tone }[] = [];
  const n = w.forecastBadges?.rain?.daysAhead;
  if (typeof n === "number" && n >= 1 && n <= 3)
    badges.push({ text: n === 1 ? "내일 강수 예보" : `${n}일 후 강수 예보`, icon: <Droplets className="h-3.5 w-3.5 shrink-0" />, tone: "base" });
  if (w.alert) badges.push({ text: getAlertLabel(w.alert), icon: <AlertTriangle className="h-3.5 w-3.5 shrink-0" />, tone: w.alert.level });
  const TONE = {
    base: { bg: "rgba(255,255,255,0.16)", bd: "rgba(255,255,255,0.22)", fg: "#FFFFFF" },
    advisory: { bg: "rgba(255,214,102,0.24)", bd: "rgba(255,214,102,0.5)", fg: "#FFE49A" },
    warning: { bg: "rgba(255,107,107,0.28)", bd: "rgba(255,160,160,0.6)", fg: "#FFD6D6" },
  } as const;

  return (
    <>
      <button
        type="button"
        onClick={() => navigate({ to: "/weather" })}
        aria-label={`${w.region} 날씨 상세 보기`}
        className="group relative flex w-full flex-col overflow-hidden rounded-[20px] text-left text-white shadow-[0_6px_16px_rgba(2,82,153,0.16)] transition-transform duration-150 ease-out active:scale-[0.99]"
        style={{ ...CARD_STYLE, minHeight: 118 }}
      >
        <div className="flex w-full items-stretch">
          <div className="flex min-w-0 flex-1 flex-col justify-between gap-1">
            <div className="flex items-center">{datePill}</div>
            <div className="absolute right-4 top-3.5 z-10 flex items-center">{regionPill}</div>

            {/* 기온 + 상태 */}
            <div className="my-auto flex items-center gap-2">
              <span className="tabular-nums text-white" style={{ fontSize: 54, fontWeight: 700, lineHeight: 0.95, letterSpacing: "-2px" }}>
                {w.current.temp}
                <span style={{ fontSize: 32, fontWeight: 700 }}>°</span>
              </span>
              <span className="truncate text-white" style={{ fontSize: 17, fontWeight: 600, lineHeight: "24px" }}>
                {w.current.desc}
              </span>
            </div>

            {w.tip ? (
              <div className="flex items-center gap-1 text-white/95" style={{ fontSize: 14, fontWeight: 600, lineHeight: "20px" }}>
                <Umbrella className="h-3.5 w-3.5 shrink-0" />
                <span>{w.tip}</span>
              </div>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1 pl-2 pt-9">
            <WeatherIllustration size={82} className="max-w-[88px]" />
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.14] transition-colors duration-150 group-active:bg-white/[0.24]"
            >
              <ChevronRight className="h-5 w-5 text-white" />
            </span>
          </div>
        </div>
        {badges.length > 0 ? (
          <div className="no-scrollbar mt-2.5 flex w-full gap-1.5 overflow-x-auto whitespace-nowrap">
            {badges.map((b) => (
              <span
                key={b.text}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 font-bold"
                style={{ fontSize: 14, background: TONE[b.tone].bg, border: `1px solid ${TONE[b.tone].bd}`, color: TONE[b.tone].fg }}
              >
                {b.icon}
                {b.text}
              </span>
            ))}
          </div>
        ) : null}
      </button>
      <WeatherRegionSheet open={regionOpen} onOpenChange={setRegionOpen} />
    </>
  );
}
