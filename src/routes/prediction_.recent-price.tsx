import { useState } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { LoadMoreButton, LIST_PAGE_SIZE } from "@/components/common/LoadMoreButton";
import { repository, useTildaData, loadTilda } from "@/features/prediction/data/source";
import { buildRecentPrice } from "@/features/prediction/data/recentPrice";
import { formatKgPrice, formatPct, formatWon, pricePerKg } from "@/features/prediction/data/calc";
import { dowOf, korMonthDay, mdDow } from "@/features/prediction/data/dates";
import { StateNotice } from "@/features/prediction/components/shared";
import { currentHistoryIndex, marketBackAction } from "@/features/prediction/returnState";

/** AI 시세 예측 → "최근 시세 보기": 선택 품목×시장의 틸다 실제 거래가격 원본만 보여준다 */
export const Route = createFileRoute("/prediction_/recent-price")({
  validateSearch: (raw: Record<string, unknown>): { cropId?: string; marketId?: string } => ({
    ...(typeof raw["cropId"] === "string" && raw["cropId"] ? { cropId: raw["cropId"] } : {}),
    ...(typeof raw["marketId"] === "string" && raw["marketId"] ? { marketId: raw["marketId"] } : {}),
  }),
  component: RecentPricePage,
  head: () => ({
    meta: [
      { title: "최근 시세 — AI 시세 예측 · AGDICT" },
      { name: "description", content: "선택한 품목·도매시장의 최근 실제 거래가격과 거래량" },
      { property: "og:title", content: "최근 시세 — AGDICT" },
      { property: "og:description", content: "선택한 품목·도매시장의 최근 실제 거래가격과 거래량" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "-" : ""}${formatKgPrice(Math.abs(v))}`;
const volumeText = (v: number | null) => (v == null ? "—" : `${formatKgPrice(v)}kg`);

function RecentPricePage() {
  const { cropId, marketId } = Route.useSearch();
  const { status } = useTildaData();
  const router = useRouter();
  const [shown, setShown] = useState(LIST_PAGE_SIZE);
  const view = status === "ready" ? buildRecentPrice(repository, cropId, marketId) : null;

  // AI 예측에서 들어온 앱 내 기록이면 뒤로(시스템 뒤로가기와 같은 복원), 아니면 안전한 내부 경로로
  const back = () => {
    if (marketBackAction(currentHistoryIndex()) === "back") router.history.back();
    else void router.navigate({ to: "/prediction", replace: true });
  };

  const header = (
    <div className="sticky top-0 z-30 flex h-12 items-center border-b border-[#F1F3F5] bg-white px-2">
      <button type="button" onClick={back} className="grid h-11 w-11 place-items-center rounded-full active:bg-[#F1F3F5]" aria-label="뒤로 가기">
        <ChevronLeft className="h-5 w-5" />
      </button>
      <h1 className="flex-1 text-center text-body font-bold text-foreground">최근 시세</h1>
      <span className="w-11" />
    </div>
  );

  const toPrediction = (
    <Link to="/prediction" className="inline-flex h-10 items-center rounded-lg bg-[#3A8A3A] px-4 text-caption font-bold text-white">
      AI 시세 예측으로
    </Link>
  );

  return (
    <AppShell
      screenId="AI예측_최근시세(DS ID 미배정)"
      screenState={!view ? (status === "error" ? "Error" : "Loading") : view.status === "ok" ? "Default" : "Empty"}
      header={header}
    >
      <div className="px-4 pb-24 pt-4">
        {status === "error" ? (
          <StateNotice
            tone="warn"
            title="시세 정보를 불러오지 못했어요"
            action={<button type="button" onClick={() => void loadTilda(true)} className="h-10 rounded-lg bg-[#3A8A3A] px-4 text-caption font-bold text-white">다시 시도</button>}
          />
        ) : !view ? (
          <div className="space-y-3" role="status" aria-label="불러오는 중">
            <div className="h-8 animate-pulse rounded bg-[#F1F3F5]" />
            <div className="h-40 animate-pulse rounded-2xl bg-[#F1F3F5]" />
          </div>
        ) : view.status === "noRelease" ? (
          <StateNotice title="공개된 시세 정보가 없어요" action={toPrediction} />
        ) : view.status === "notFound" ? (
          <StateNotice title="품목 또는 도매시장을 확인할 수 없어요" description="AI 시세 예측에서 품목과 도매시장을 다시 선택해주세요." action={toPrediction} />
        ) : (
          <>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-xl bg-[#F8F9FA] px-3 py-2.5 text-caption text-[#495057]">
              <dt className="text-[#868E96]">품목</dt>
              <dd className="font-semibold text-foreground">{view.crop.crop_name}</dd>
              <dt className="text-[#868E96]">도매시장</dt>
              <dd className="font-semibold text-foreground">{view.market.market_name}</dd>
              <dt className="text-[#868E96]">가격 단위</dt>
              <dd className="break-keep font-semibold text-foreground">
                {view.unitKg != null && view.crop.trade_unit ? `원/kg (${formatKgPrice(view.unitKg)}kg ${view.crop.trade_unit} 기준 가격을 kg로 환산)` : "원본 거래단위 (kg 환산 불가)"}
              </dd>
            </dl>

            {view.status === "noData" || !view.latest ? (
              <StateNotice className="mt-4" title="실제 거래가격 정보가 없어요" description={`${view.crop.crop_name} × ${view.market.market_name}의 거래 기록이 없어요.`} />
            ) : (
              <section aria-label="최근 실제 시세" className="mt-4 rounded-2xl border border-[#E9ECEF] bg-white p-4">
                <div className="text-meta font-semibold text-[#6C757D]">
                  최근 실제 거래일 · {korMonthDay(view.latest.trade_date)} ({dowOf(view.latest.trade_date)})
                </div>
                <div className="mt-2 flex flex-wrap items-baseline gap-x-1 tabular-nums">
                  {view.latestKg != null ? (
                    <>
                      <span className="text-heading font-black text-foreground">{formatKgPrice(view.latestKg)}</span>
                      <span className="text-body font-bold text-foreground">원/kg</span>
                    </>
                  ) : (
                    <span className="text-heading font-black text-foreground">{formatWon(view.latest.actual_avg_price)}</span>
                  )}
                </div>
                {view.unitKg != null && view.crop.trade_unit ? (
                  <div className="mt-0.5 text-meta text-[#6C757D]">
                    {formatKgPrice(view.unitKg)}kg {view.crop.trade_unit} {formatWon(view.latest.actual_avg_price)}
                  </div>
                ) : null}
                <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 border-t border-[#F1F3F5] pt-3 text-caption">
                  <dt className="text-[#6C757D]">거래량</dt>
                  <dd className="text-right font-semibold tabular-nums text-foreground">{volumeText(view.latest.trade_volume_kg)}</dd>
                  <dt className="text-[#6C757D]">{view.previous ? `직전 거래일(${mdDow(view.previous.trade_date)}) 대비` : "직전 거래일 대비"}</dt>
                  <dd
                    className={`text-right font-semibold tabular-nums ${view.diffKg == null || view.diffKg === 0 ? "text-foreground" : view.diffKg > 0 ? "text-[#E03131]" : "text-[#1971C2]"}`}
                  >
                    {!view.previous
                      ? "직전 거래일 정보 없음"
                      : view.diffKg != null
                        ? `${signed(view.diffKg)}원/kg (${formatPct(view.pct)})`
                        : formatPct(view.pct)}
                  </dd>
                </dl>
              </section>
            )}

            {view.historyDesc.length > 0 ? (
              <section aria-label="실제 거래가격 이력" className="mt-6">
                <h2 className="text-subtitle font-bold text-foreground">실제 거래가격 이력</h2>
                <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-4 border-b border-[#E9ECEF] py-2 text-meta font-semibold text-[#6C757D]">
                  <span>거래일</span>
                  <span className="text-right">{view.unitKg != null ? "가격(원/kg)" : "가격"}</span>
                  <span className="min-w-[88px] text-right">거래량</span>
                </div>
                <ul>
                  {view.historyDesc.slice(0, shown).map((r) => (
                    <li key={r.trade_date} className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-4 border-b border-[#F1F3F5] py-2.5 text-caption tabular-nums">
                      <span className="text-[#495057]">{mdDow(r.trade_date)}</span>
                      <span className="text-right font-semibold text-foreground">
                        {view.unitKg != null ? formatKgPrice(pricePerKg(r.actual_avg_price, view.unitKg)) : formatWon(r.actual_avg_price)}
                      </span>
                      <span className="min-w-[88px] text-right text-[#495057]">{volumeText(r.trade_volume_kg)}</span>
                    </li>
                  ))}
                </ul>
                {view.historyDesc.length > shown ? <LoadMoreButton className="mt-3" onClick={() => setShown((n) => n + LIST_PAGE_SIZE)} /> : null}
              </section>
            ) : null}
          </>
        )}
      </div>
    </AppShell>
  );
}
