import { Database } from "lucide-react";
import type { PredictionScreen } from "../data/screen";
import { formatKgPrice, formatPct, pricePerKg } from "../data/calc";
import { kstShort, md } from "../data/dates";
import { InlineBadge } from "./shared";

/** AI 데이터 공개 기준 / 선택 예측 기준 / 실제 거래 기준을 서로 구분해 표시 */
export function PredictionBasisPanel({ screen }: { screen: PredictionScreen }) {
  const { release, prediction, latestChange, unitKg } = screen;
  const latest = latestChange.latest;
  const prev = latestChange.previous;
  return (
    <section aria-label="데이터 기준" className="mt-3 space-y-1.5 rounded-2xl border border-[#E9ECEF] bg-[#F8F9FA] px-3 py-2.5 text-meta leading-snug text-[#495057]">
      <div className="flex flex-wrap items-center gap-1.5">
        <Database className="h-3.5 w-3.5 text-[#868E96]" aria-hidden />
        {release ? (
          <span>
            AI 데이터 공개 기준일 <b>{md(release.release_date)}</b>
            {release.completed_at ? ` · 적재 완료 ${kstShort(release.completed_at)}` : ""}
          </span>
        ) : (
          <span className="font-bold">공개된 예측 데이터 없음</span>
        )}
        {screen.releaseStale ? <InlineBadge>이전 기준 자료</InlineBadge> : null}
        {screen.newerRunning ? <InlineBadge tone="amber">최신 데이터 준비 중</InlineBadge> : null}
      </div>
      {prediction ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span>
            선택 예측 기준일 <b>{md(prediction.prediction_base_date)}</b> · {prediction.prediction_horizon}일
            {` · 생성 ${kstShort(prediction.created_at) ?? "—"}`}
            {prediction.updated_at ? ` · 수정 ${kstShort(prediction.updated_at)}` : ""}
          </span>
          {screen.predictionIsPrevious ? <InlineBadge>이전 기준 예측</InlineBadge> : null}
        </div>
      ) : null}
      {screen.crop && screen.market ? (
        <div>
          {latest ? (
            <span>
              최근 실제가 <b>{formatKgPrice(pricePerKg(latest.actual_avg_price, unitKg))}원/kg</b> ({md(latest.trade_date)} 기준)
              {" · "}
              {prev ? `직전 거래일 ${md(prev.trade_date)} 대비 ${formatPct(latestChange.pct)}` : "직전 거래일 —"}
            </span>
          ) : (
            <span>최근 실제가 — (공개 기준 이내 거래 기록 없음)</span>
          )}
        </div>
      ) : null}
    </section>
  );
}
