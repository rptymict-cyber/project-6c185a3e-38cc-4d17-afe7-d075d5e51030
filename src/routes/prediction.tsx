import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { applyMarketSelection } from "@/lib/goto-market";
import { AppShell } from "@/components/app-shell";
import { AppHeader } from "@/components/app-header";
import { PredictionChart } from "@/features/prediction/components/PredictionChart";
import { PredictionCompareCards } from "@/features/prediction/components/PredictionCompareCards";
import { PredictionConditionGrid } from "@/features/prediction/components/PredictionConditionGrid";
import { PredictionInsightCard } from "@/features/prediction/components/PredictionInsightCard";
import { PredictionScenarioCards } from "@/features/prediction/components/PredictionScenarioCards";
import { SelectedDayCard } from "@/features/prediction/components/SelectedDayCard";
import { TurningPointList } from "@/features/prediction/components/TurningPointList";
import { MarketWeatherCard } from "@/features/prediction/components/MarketWeatherCard";
import { PredictionReportCard, ReferencedArticles } from "@/features/prediction/components/PredictionReportCard";
import { SectionBoundary, SectionTitle, StateNotice } from "@/features/prediction/components/shared";
import { usePredictionView } from "@/features/prediction/usePredictionView";
import { applyCropSelection, useOpenSheet, usePredictionScreen } from "@/features/prediction/usePredictionScreen";
import { loadTilda, repository } from "@/features/prediction/data/source";
import { resolveCropId, resolveMarketId } from "@/features/prediction/data/migrate";
import { formatKgPrice, predictionEndDate } from "@/features/prediction/data/calc";
import { addDays, korMonthDay } from "@/features/prediction/data/dates";
import { HORIZONS, type Horizon } from "@/features/prediction/data/contract";
import { clearReturnSnapshot, markMarketEntryFromPrediction, readReturnSnapshot, saveReturnSnapshot } from "@/features/prediction/returnState";

interface PredictionSearch {
  crop?: string;
  cropId?: string;
  market?: string;
  days?: string;
  view?: string;
  entrySource?: string;
}

export const Route = createFileRoute("/prediction")({
  component: PredictionPage,
  validateSearch: (raw: Record<string, unknown>): PredictionSearch => {
    const out: PredictionSearch = {};
    for (const k of ["crop", "cropId", "market", "days", "view", "entrySource"] as const) {
      const v = raw[k];
      if (typeof v === "string" || typeof v === "number") out[k] = String(v);
    }
    return out;
  },
  head: () => ({
    meta: [
      { title: "AI 시세 예측 — AGDICT" },
      { name: "description", content: "품목·도매시장별 AI 예상 시세, 출하·매입 추천일과 50% 예측 범위를 원/kg 기준으로 확인하세요." },
      { property: "og:title", content: "AI 시세 예측 — AGDICT" },
      { property: "og:description", content: "품목·도매시장별 AI 예상 시세와 출하·매입 추천일을 확인하세요." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function PredictionPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const store = usePredictionView();
  const screen = usePredictionScreen();
  const openSheet = useOpenSheet();
  const [linkError, setLinkError] = useState<string | null>(null);

  // 저장 링크 직접 진입: 확인 가능한 ID만 적용하고, 모르는 값은 조용히 바꾸지 않고 안내
  useEffect(() => {
    if (screen.dataStatus !== "ready") return;
    const rawCrop = search.crop ?? search.cropId;
    const { market, days, view } = search;
    if (!rawCrop && !market && !days && !view) return;
    const errors: string[] = [];
    if (rawCrop) {
      const id = resolveCropId(rawCrop, repository);
      if (id) applyCropSelection(id);
      else {
        errors.push("품목");
        store.setCropId(null);
      }
    }
    if (market) {
      const id = resolveMarketId(market, repository);
      if (id) store.setMarketId(id);
      else errors.push("시장");
    }
    if (days) {
      const h = Number(days) === 10 ? 7 : Number(days);
      if (HORIZONS.includes(h as Horizon)) store.setHorizon(h as Horizon);
      else errors.push("기간");
    }
    if (view === "farmer" || view === "wholesaler") store.setViewpoint(view);
    setLinkError(errors.length ? `링크의 ${errors.join("·")} 정보를 확인할 수 없어요. 다시 선택해주세요.` : null);
    navigate({ to: "/prediction", search: {}, replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen.dataStatus, search.crop, search.cropId, search.market, search.days, search.view]);

  // 시세 화면에서 돌아왔을 때: 저장하지 않던 차트 선택 날짜·스크롤 위치를 되살린다 (같은 예측 묶음일 때만)
  useEffect(() => {
    if (screen.dataStatus !== "ready" || !screen.prediction) return;
    const snap = readReturnSnapshot();
    if (!snap) return;
    clearReturnSnapshot();
    if (snap.predictionId === screen.prediction.prediction_id && snap.selectedDate) store.setSelectedDate(snap.selectedDate);
    if (snap.scrollY > 0) requestAnimationFrame(() => window.scrollTo({ top: snap.scrollY }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen.dataStatus, screen.prediction?.prediction_id]);

  const isFarmer = store.viewpoint === "farmer";
  const { comboState, prediction, crop, market, unitKg } = screen;
  const recDate = screen.recState.kind === "ok" || screen.recState.kind === "noPrice" ? screen.recState.date : null;
  const quantityLabel = store.quantityKg != null ? `${formatKgPrice(store.quantityKg)}kg` : null;
  const screenState = comboState === "ready" ? "Default" : "Empty";

  return (
    <AppShell screenId="PRED-001_AI시세예측" screenState={screenState} header={<AppHeader title="AI 시세 예측" showRefresh={false} />}>
      <div className="px-4 pb-16">
        <div className="sticky top-0 z-20 -mx-4 border-b border-[#E9ECEF] bg-[#F8F9FA]/95 px-4 py-2 text-center text-meta font-semibold text-[#495057] backdrop-blur">
          AI 예측은 참고용이며 실제 가격과 다를 수 있어요
        </div>

        {linkError || store.idNotice ? (
          <div role="alert" className="mt-3 flex items-start gap-2 rounded-xl bg-[#FFF4E6] px-3 py-2 text-meta font-semibold text-[#B35C00]">
            <span className="flex-1">{linkError ?? store.idNotice}</span>
            <button
              type="button"
              aria-label="안내 닫기"
              onClick={() => {
                setLinkError(null);
                store.clearIdNotice();
              }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        <Band first>
        <PredictionConditionGrid
          viewpoint={store.viewpoint}
          onViewpointChange={store.setViewpoint}
          cropLabel={crop?.crop_name ?? null}
          marketLabel={market?.market_name ?? null}
          marketHint={comboState === "unsupported" ? "예측 미지원" : null}
          quantityLabel={quantityLabel}
          quantityHint={store.quantityNotice ? "수량을 다시 입력해주세요" : null}
          horizon={store.horizon}
          onHorizonChange={store.setHorizon}
          onCropClick={() => openSheet("/prediction/sheet/crop")}
          onMarketClick={() => openSheet("/prediction/sheet/market")}
          onQuantityClick={() => openSheet("/prediction/sheet/quantity")}
        />

        {/* 조건 아래에는 실제 prediction_base_date 한 줄만 (공개·적재 정보, 실제가·등락은 내부 로직으로만 유지) */}
        {screen.dataStatus === "ready" && comboState === "ready" && prediction ? (
          <p className="mt-2 px-1 text-meta font-semibold text-[#495057]">{korMonthDay(prediction.prediction_base_date)} 기준 예측</p>
        ) : null}

        {screen.dataStatus !== "ready" ? (
          screen.dataStatus === "error" ? (
            <StateNotice
              className="mt-4"
              tone="warn"
              title="예측 데이터를 불러오지 못했어요"
              description="네트워크 상태를 확인한 뒤 다시 시도해주세요."
              action={
                <button type="button" onClick={() => void loadTilda(true)} className="h-10 rounded-lg bg-[#3A8A3A] px-4 text-caption font-bold text-white">
                  다시 시도
                </button>
              }
            />
          ) : (
            <div className="mt-4 space-y-3" role="status" aria-label="예측 데이터를 불러오는 중">
              <div className="h-48 animate-pulse rounded-3xl bg-[#F1F3F5]" />
              <div className="h-24 animate-pulse rounded-2xl bg-[#F1F3F5]" />
              <div className="h-64 animate-pulse rounded-2xl bg-[#F1F3F5]" />
            </div>
          )
        ) : comboState === "noRelease" ? (
          <StateNotice className="mt-4" title="공개된 예측 데이터 없음" description="AI 예측 데이터가 아직 한 번도 공개되지 않았어요." />
        ) : comboState === "noCrop" ? (
          <StateNotice className="mt-4" title="품목을 선택해주세요" description="품목과 도매시장을 선택하면 AI 예측을 확인할 수 있어요." />
        ) : comboState === "noSupportedMarkets" ? (
          <StateNotice className="mt-4" tone="warn" title="예측 미지원 품목" description={`${crop?.crop_name}은(는) 예측을 지원하는 시장이 없어요.`} />
        ) : comboState === "noMarket" ? (
          <StateNotice className="mt-4" title="도매시장을 선택해주세요" />
        ) : comboState === "unsupported" ? (
          <StateNotice
            className="mt-4"
            tone="warn"
            title="예측 미지원"
            description={`${crop?.crop_name} × ${market?.market_name} 조합은 AI 예측을 지원하지 않아요.`}
            action={
              <button type="button" onClick={() => openSheet("/prediction/sheet/market")} className="h-10 rounded-lg bg-[#3A8A3A] px-4 text-caption font-bold text-white">
                지원 시장 선택
              </button>
            }
          />
        ) : comboState === "preparing" ? (
          <StateNotice className="mt-4" title="예측 정보를 준비하고 있어요" description={`${crop?.crop_name} × ${market?.market_name}의 ${store.horizon}일 예측이 아직 공개되지 않았어요. 다른 기간이나 시장을 선택해보세요.`} />
        ) : null}

        {screen.dataStatus === "ready" && comboState === "ready" && prediction ? (
          <>
            <SectionBoundary name="추천">
              <div className="mt-4">
                <PredictionInsightCard
                  viewpoint={store.viewpoint}
                  state={screen.recState}
                  horizon={store.horizon}
                  unitKg={unitKg}
                  quantityKg={store.quantityKg}
                  hasContent={!!(screen.recommendation?.recommendation_content || screen.recommendation?.recommendation_summary?.trim())}
                  onOpenRationale={() => openSheet("/prediction/sheet/recommendation")}
                  onOpenMarket={() => {
                    // 복귀용: AI 조건은 이미 저장됨. 차트 선택일·스크롤만 따로 보존하고 시세 화면 진입 기록을 남긴다
                    saveReturnSnapshot({ selectedDate: screen.selectedDate, scrollY: window.scrollY, predictionId: prediction.prediction_id });
                    markMarketEntryFromPrediction();
                    // 일반 시세 메뉴로 이동 (확인된 품목명 매핑만, 시장 UUID·등급·품종은 넘기지 않음)
                    const legacy = crop ? LEGACY_ROUTE_CROP[crop.crop_name] : undefined;
                    if (legacy) applyMarketSelection(legacy);
                    navigate({ to: "/market", search: { from: "prediction" } });
                  }}
                />
              </div>
            </SectionBoundary>
          </>
        ) : null}
        </Band>

        {screen.dataStatus === "ready" && comboState === "ready" && prediction ? (
          <>
            <Band label="가격 예측 차트">
              <SectionTitle>가격 예측 차트</SectionTitle>
              <SectionBoundary name="가격 예측 차트">
                <div>
                  <PredictionChart
                    rows={screen.axis}
                    unitKg={unitKg}
                    horizon={store.horizon}
                    selectedDate={screen.selectedDate}
                    recommendedDate={recDate}
                    turning={screen.turning}
                    onSelectDate={store.setSelectedDate}
                    resetKey={`${prediction.prediction_id}:${market?.market_id ?? ""}:${store.horizon}`}
                  />
                </div>
                <SelectedDayCard
                  date={screen.selectedDate}
                  day={screen.selectedDay}
                  isRecommended={!!recDate && recDate === screen.selectedDate}
                  recommendationPast={(screen.recState.kind === "ok" || screen.recState.kind === "noPrice") && screen.recState.past}
                  isFarmer={isFarmer}
                  unitKg={unitKg}
                  quantityKg={store.quantityKg}
                  reflected={screen.reflected}
                  reflectedDate={prediction.actual_price_last_date}
                  onOpenRange={() => screen.selectedDate && openSheet("/prediction/sheet/range", { date: screen.selectedDate })}
                />
                <TurningPointList key={`${prediction.prediction_id}:${store.horizon}`} points={screen.turning} />
                <div className="mt-5">
                  <PredictionScenarioCards
                    summary={screen.summary}
                    remaining={screen.remaining}
                    unitKg={unitKg}
                    rangeStart={addDays(prediction.prediction_base_date, 1)}
                    rangeEnd={predictionEndDate(prediction)}
                    hasClosedDays={prediction.daily_predictions.some((d) => d.is_market_closed)}
                    ended={screen.predictionEnded}
                  />
                </div>
              </SectionBoundary>
            </Band>
          </>
        ) : null}

        {screen.dataStatus === "ready" && screen.compare ? (
          <Band>
            <SectionBoundary name="출하·매입 비교">
              <PredictionCompareCards
                isFarmer={isFarmer}
                compare={screen.compare}
                unitKg={unitKg}
                quantityKg={store.quantityKg}
                publishedDate={screen.release?.release_date ?? null}
                repo={repository}
                onPickDate={() => openSheet("/prediction/sheet/compare-dates")}
                onPickMarket={() => openSheet("/prediction/sheet/compare-markets")}
              />
            </SectionBoundary>
          </Band>
        ) : null}

        {screen.dataStatus === "ready" && comboState === "ready" && prediction ? (
          <>
          <Band label="시장 날씨">
            <SectionTitle>시장 날씨</SectionTitle>
            <SectionBoundary name="시장 날씨">
              <MarketWeatherCard
                weather={repository.getWeather(market?.market_id, screen.selectedDate, screen.release?.release_date ?? null)}
                date={screen.selectedDate}
                marketName={market?.market_name ?? null}
              />
            </SectionBoundary>
          </Band>
          <Band label="예측 근거">
            <SectionTitle>예측 근거</SectionTitle>
            <SectionBoundary name="가격 전망 리포트">
              <PredictionReportCard lookup={screen.report} crop={crop} />
            </SectionBoundary>
            <SectionBoundary name="참고한 보고서">
              <div className="mt-5">
                <ReferencedArticles ids={screen.report?.report.referenced_article_ids ?? null} repo={repository} />
              </div>
            </SectionBoundary>
          </Band>
          </>
        ) : null}

        <p className="mt-2 px-2 text-center text-meta leading-snug text-[#868E96]">
          예상 시세는 실제 시세와 다를 수 있어요. 최종 판단은 사용자에게 있어요.
        </p>
      </div>
      <Outlet />
    </AppShell>
  );
}

/** 화면 구획: 흰 바탕 + 구획 사이 8px 옅은 회색 띠 (카드 테두리 대신 면으로 구분) */
function Band({ children, first = false, label }: { children: ReactNode; first?: boolean; label?: string }) {
  return (
    <section aria-label={label} className={first ? "-mx-4 px-4 pb-6" : "-mx-4 border-t-8 border-[#F1F3F5] px-4 py-6"}>
      {children}
    </section>
  );
}

/** 일반 시세 메뉴의 품목 키 (품목명 기준, 품종·등급은 넘기지 않음) */
const LEGACY_ROUTE_CROP: Record<string, string> = {
  사과: "apple",
  배추: "cabbage",
  무: "radish",
  양파: "onion",
  마늘: "garlic",
};
