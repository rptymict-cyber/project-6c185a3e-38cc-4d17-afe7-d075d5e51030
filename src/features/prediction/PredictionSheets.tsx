/**
 * 예측 화면의 시트 Route 본문. 각 Route는 부모(/prediction) 위에 시트를 연 상태로 렌더하고,
 * 닫기/적용 시 부모 또는 안전한 내부 return으로 돌아간다.
 */
import { DatePickerSheet } from "@/components/date-picker-sheet";
import { usePredictionView } from "./usePredictionView";
import { applyCropSelection, useCloseSheet, usePredictionScreen } from "./usePredictionScreen";
import { repository, useTildaData } from "./data/source";
import { PredictionConditionsSheet } from "./components/PredictionConditionsSheet";
import { marketPredictionStatus } from "./data/marketStatus";
import { CompareMarketsSheet } from "./components/CompareMarketsSheet";
import { PredictionRangeDetailSheet } from "./components/PredictionRangeDetailSheet";
import { PredictionSheetFrame, SheetCloseButton } from "./components/PredictionSheetFrame";
import { MarkdownView, SourceUnitNotice } from "./components/shared";
import { dayState } from "./data/calc";
import { kstFull, korMonthDay } from "./data/dates";

function useOpenClose() {
  const close = useCloseSheet();
  return { open: true, onOpenChange: (o: boolean) => !o && close(), close };
}

/**
 * 조건 변경(기간·품목·도매시장·수량) 통합 시트. "적용"에서만 기존 확정 함수로 저장한다.
 * 이전의 품목·도매시장·수량 개별 시트 경로도 같은 시트를 연다.
 */
export function ConditionsSheetRoute() {
  const { open, onOpenChange, close } = useOpenClose();
  const st = usePredictionView();
  // 직접 진입 시 데이터가 준비되면 확정값으로 다시 초기화되도록 버전으로 key를 건다
  const { version } = useTildaData();
  const published = repository.getPublishedRelease()?.release_date ?? null;
  return (
    <PredictionConditionsSheet
      key={version}
      open={open}
      onOpenChange={onOpenChange}
      crops={repository.listCrops()}
      value={{ horizon: st.horizon, cropId: st.cropId, marketId: st.marketId }}
      quantityKg={st.quantityKg}
      quantityLabel={st.viewpoint === "farmer" ? "출하량" : "매입량"}
      marketsFor={(cropId) => repository.listMarketsForCrop(cropId)}
      statusFor={(option, horizon) => marketPredictionStatus(option, repository, horizon, published)}
      onApply={(next) => {
        // 시장을 먼저 확정하면 품목 변경 규칙(applyCropSelection)이 지원 조합으로 보고 시장을 다시 바꾸지 않는다
        if (next.marketId && next.marketId !== st.marketId) st.setMarketId(next.marketId);
        if (next.cropId && next.cropId !== st.cropId) applyCropSelection(next.cropId);
        if (next.horizon !== st.horizon) st.setHorizon(next.horizon);
        if (next.quantityKg !== st.quantityKg || st.quantityNotice) st.setQuantityKg(next.quantityKg);
        close();
      }}
    />
  );
}

export const CropSheetRoute = ConditionsSheetRoute;
export const MarketSheetRoute = ConditionsSheetRoute;
export const QuantitySheetRoute = ConditionsSheetRoute;

export function RangeSheetRoute({ date }: { date?: string }) {
  const { open, onOpenChange } = useOpenClose();
  const screen = usePredictionScreen();
  const viewpoint = usePredictionView((s) => s.viewpoint);
  const quantityKg = usePredictionView((s) => s.quantityKg);
  const d = date ?? screen.selectedDate;
  return (
    <PredictionRangeDetailSheet
      open={open}
      onOpenChange={onOpenChange}
      date={d}
      day={dayState(screen.prediction, d)}
      unitKg={screen.unitKg}
      quantityKg={quantityKg}
      isFarmer={viewpoint === "farmer"}
    />
  );
}

export function CompareMarketsSheetRoute() {
  const { open, onOpenChange, close } = useOpenClose();
  const screen = usePredictionScreen();
  const setCompareMarketIds = usePredictionView((s) => s.setCompareMarketIds);
  const saved = usePredictionView((s) => s.compareMarketIds);
  return (
    <CompareMarketsSheet
      open={open}
      onOpenChange={onOpenChange}
      options={screen.marketOptions}
      saved={saved}
      currentMarketId={screen.market?.market_id ?? null}
      onChange={(ids) => {
        setCompareMarketIds(ids);
        close();
      }}
    />
  );
}

export function CompareDatesSheetRoute() {
  const { open, onOpenChange } = useOpenClose();
  const screen = usePredictionScreen();
  const setCompareDates = usePredictionView((s) => s.setCompareDates);
  const av = screen.compare?.availability;
  const dates = screen.compare?.dates ?? [];
  const allowed = new Set(av?.allowed ?? []);
  return (
    <DatePickerSheet
      open={open}
      onOpenChange={onOpenChange}
      selected={dates[1] ?? dates[0] ?? screen.today}
      title="비교 날짜 선택"
      description="서로 다른 날짜 2개를 선택해주세요"
      confirmLabel="적용"
      showToday={false}
      allowFuture
      todayIso={screen.today}
      minIso={av?.min ?? screen.today}
      maxIso={av?.max ?? screen.today}
      hasDataFor={(iso) => allowed.has(iso)}
      disabledReason={(iso) =>
        av?.blocked.get(iso) ?? (iso < screen.today ? "이미 지난 날짜예요" : "30일 예측 범위 밖의 날짜예요")
      }
      pair={{ baseIso: dates[0] ?? "", compareIso: dates[1] ?? "", onConfirm: (a, b) => setCompareDates([a, b]) }}
      onConfirm={() => {}}
    />
  );
}

export function RecommendationSheetRoute() {
  const { open, onOpenChange, close } = useOpenClose();
  const screen = usePredictionScreen();
  const rec = screen.recommendation;
  const content = rec?.recommendation_content;
  const title = usePredictionView((s) => (s.viewpoint === "farmer" ? "AI 출하 추천 근거" : "AI 매입 추천 근거"));
  const summary = rec?.recommendation_summary?.trim() ?? "";
  const edited = rec?.updated_at && rec.updated_at !== rec.created_at ? kstFull(rec.updated_at) : null;
  return (
    <PredictionSheetFrame open={open} onOpenChange={onOpenChange} title={title} footer={<SheetCloseButton onClick={close} />}>
      <div className="px-5 pb-4 pt-2">
        {rec ? (
          <p className="text-meta text-[#868E96]">
            {rec.recommended_date ? `추천일 ${korMonthDay(rec.recommended_date)}` : "추천일 없음"}
            {rec.created_at ? ` · 작성 ${kstFull(rec.created_at)}` : ""}
            {edited ? ` · 수정 ${edited}` : ""}
          </p>
        ) : null}
        {summary || content ? (
          <div className="mt-2">
            <SourceUnitNotice crop={screen.crop} subject="추천 내용" />
          </div>
        ) : null}
        {/* 제공된 추천 요약·본문 원문 그대로 (앱에서 문장을 새로 만들거나 고치지 않음) */}
        {summary ? <p className="mt-2 whitespace-pre-line rounded-xl bg-[#F3FAF6] px-3 py-2.5 text-caption font-semibold leading-relaxed text-[#1F5C3B]">{summary}</p> : null}
        {content ? (
          <div className="mt-2">
            <MarkdownView source={content} />
          </div>
        ) : !summary ? (
          <p className="mt-3 rounded-xl bg-[#F8F9FA] px-3 py-3 text-caption text-[#495057]">제공된 추천 내용이 없어요</p>
        ) : null}
      </div>
    </PredictionSheetFrame>
  );
}
