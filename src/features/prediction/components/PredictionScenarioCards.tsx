import type { MedianSummary } from "../data/calc";
import { formatKgPrice, pricePerKg } from "../data/calc";
import { md, mdDow } from "../data/dates";

function dateText(dates: string[]) {
  if (dates.length <= 1) return dates[0] ? mdDow(dates[0]) : "";
  return `${mdDow(dates[0]!)} 외 ${dates.length - 1}일`;
}

/** 기간 요약: 유효 median의 최고 / 산술평균 / 최저 */
export function PredictionScenarioCards({
  summary,
  remaining,
  unitKg,
  horizon,
  rangeStart,
  rangeEnd,
  ended,
  today,
}: {
  summary: MedianSummary | null;
  remaining: MedianSummary | null;
  unitKg: number | null;
  horizon: number;
  rangeStart: string | null;
  rangeEnd: string | null;
  ended: boolean;
  today: string;
}) {
  const kg = (v: number) => formatKgPrice(pricePerKg(v, unitKg));
  return (
    <section aria-label="기간 요약">
      <div className="mb-1.5 text-meta text-[#868E96]">
        생성 기준 {horizon}일{rangeStart && rangeEnd ? ` · ${md(rangeStart)}~${md(rangeEnd)}` : ""} · 원/kg
      </div>
      {summary ? (
        <div className="grid grid-cols-3 gap-2">
          <Card title="기간 내 최고 예상가" value={kg(summary.max.value)} sub={dateText(summary.max.dates)} tone="up" />
          <Card title="기간 평균 예상가" value={kg(summary.avg)} sub={`유효 ${summary.count}일`} tone="mid" />
          <Card title="기간 내 최저 예상가" value={kg(summary.min.value)} sub={dateText(summary.min.dates)} tone="down" />
        </div>
      ) : (
        <p className="rounded-xl bg-[#F8F9FA] px-3 py-2.5 text-caption text-[#495057]">유효한 예상가가 없어 기간 요약을 계산할 수 없어요.</p>
      )}
      {ended ? (
        <p className="mt-2 text-meta text-[#868E96]">이 예측 기간은 이미 끝났어요 (오늘 {md(today)}).</p>
      ) : remaining ? (
        <p className="mt-2 text-meta text-[#495057]">
          남은 예측({md(today)} 이후): 최고 {kg(remaining.max.value)} · 최저 {kg(remaining.min.value)}원/kg
        </p>
      ) : null}
    </section>
  );
}

function Card({ title, value, sub, tone }: { title: string; value: string; sub: string; tone: "up" | "mid" | "down" }) {
  return (
    <div
      className={
        "min-w-0 rounded-[13px] p-2.5 text-center " +
        (tone === "mid" ? "border-2 border-[#2E9E6B] bg-[#F0F9F0]" : "border border-[#E9ECEF] bg-white")
      }
    >
      <div className={"break-keep text-meta font-bold leading-tight " + (tone === "up" ? "text-[#C92A2A]" : tone === "down" ? "text-[#1864AB]" : "text-[#1F5C1F]")}>
        {tone === "up" ? "▲ " : tone === "down" ? "▼ " : "● "}
        {title}
      </div>
      <div className="mt-1 truncate text-subtitle font-black tabular-nums text-foreground">{value}</div>
      <div className="mt-0.5 truncate text-meta font-semibold text-[#868E96]">{sub}</div>
    </div>
  );
}
