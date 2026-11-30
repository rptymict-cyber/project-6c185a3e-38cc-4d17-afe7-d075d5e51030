import { createFileRoute } from "@tanstack/react-router";
import { RecommendationSheetRoute } from "@/features/prediction/PredictionSheets";

export const Route = createFileRoute("/prediction/sheet/recommendation")({
  validateSearch: (raw: Record<string, unknown>): { return?: string } =>
    typeof raw.return === "string" ? { return: raw.return } : {},
  component: RecommendationSheetRoute,
  head: () => ({
    meta: [
      { title: "AI 추천 근거 — AI 시세 예측 · AGDICT" },
      { name: "description", content: "AI 시세 예측 화면의 AI 추천 근거 시트" },
      { property: "og:title", content: "AI 추천 근거 — AI 시세 예측 · AGDICT" },
      { property: "og:description", content: "AI 시세 예측 화면의 AI 추천 근거 시트" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
