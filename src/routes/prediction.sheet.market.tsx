import { createFileRoute } from "@tanstack/react-router";
import { MarketSheetRoute } from "@/features/prediction/PredictionSheets";

export const Route = createFileRoute("/prediction/sheet/market")({
  validateSearch: (raw: Record<string, unknown>): { return?: string } =>
    typeof raw.return === "string" ? { return: raw.return } : {},
  component: MarketSheetRoute,
  head: () => ({
    meta: [
      { title: "예측 도매시장 선택 — AI 시세 예측 · AGDICT" },
      { name: "description", content: "AI 시세 예측 화면의 예측 도매시장 선택 시트" },
      { property: "og:title", content: "예측 도매시장 선택 — AI 시세 예측 · AGDICT" },
      { property: "og:description", content: "AI 시세 예측 화면의 예측 도매시장 선택 시트" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
