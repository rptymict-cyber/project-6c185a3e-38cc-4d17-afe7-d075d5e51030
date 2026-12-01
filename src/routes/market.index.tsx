import { createFileRoute, useRouter } from "@tanstack/react-router";
import { DetailHeader } from "@/components/detail-header";
import { currentHistoryIndex, marketBackAction } from "@/features/prediction/returnState";
import { AppShell } from "@/components/app-shell";
import { AppHeader } from "@/components/app-header";
import { BottomNav } from "@/components/bottom-nav";
import { MarketSearchBar } from "@/components/market-v2/MarketSearchBar";
import { MarketFilterBar } from "@/components/market-v2/MarketFilterBar";
import { ProPriceHeadlineCard } from "@/components/market-v2/ProPriceHeadlineCard";
import { ProAnalysisSection } from "@/components/market-v2/ProAnalysisSection";
import { getMarketQuote } from "@/lib/mock/market-analysis";
import { useMarketFilter } from "@/store/market";

void BottomNav;

export const Route = createFileRoute("/market/")({
  // AI 시세 예측 "최근 시세 보기"에서 들어온 경우만 from=prediction (다른 값은 버린다)
  validateSearch: (raw: Record<string, unknown>): { from?: "prediction" } => (raw["from"] === "prediction" ? { from: "prediction" } : {}),
  component: MarketPage,
  head: () => ({
    meta: [
      { title: "시세 — AGDICT" },
      {
        name: "description",
        content: "품목별·도매시장별 농산물 시세를 한눈에 확인하세요.",
      },
    ],
  }),
});

function MarketPage() {
  const f = useMarketFilter();
  const router = useRouter();
  const { from } = Route.useSearch();
  // 앱 내 기록이 AI 예측이면 뒤로(브라우저 뒤로가기와 같은 결과), 아니면 안전한 내부 경로로
  const backToPrediction = () => {
    if (marketBackAction(currentHistoryIndex()) === "back") router.history.back();
    else void router.navigate({ to: "/prediction", replace: true });
  };
  const quote = getMarketQuote({
    itemId: f.itemId,
    varietyId: f.varietyId,
    marketId: f.marketId,
    unit: f.unit,
    date: f.date,
  });

  return (
    <AppShell
      screenId="MKT-001_시세조회"
      header={from === "prediction" ? <DetailHeader title="시세 조회" onBack={backToPrediction} /> : <AppHeader title="시세 조회" />}
    >
      <MarketSearchBar />
      <MarketFilterBar />

      {/* Common headline card */}
      <div className="px-4">
        <ProPriceHeadlineCard
          itemId={f.itemId}
          itemLabel={f.itemLabel}
          varietyLabel={f.varietyLabel}
          marketLabel={f.marketLabel}
          varietyId={f.varietyId}
          quote={quote}
        />
      </div>

      <ProAnalysisSection />
    </AppShell>
  );
}
