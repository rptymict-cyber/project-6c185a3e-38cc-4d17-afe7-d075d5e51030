import { createFileRoute } from "@tanstack/react-router";
import { CropSheetRoute } from "@/features/prediction/PredictionSheets";

export const Route = createFileRoute("/prediction/sheet/crop")({
  validateSearch: (raw: Record<string, unknown>): { return?: string } =>
    typeof raw.return === "string" ? { return: raw.return } : {},
  component: CropSheetRoute,
  head: () => ({
    meta: [
      { title: "예측 품목 선택 — AI 시세 예측 · AGDICT" },
      { name: "description", content: "AI 시세 예측 화면의 예측 품목 선택 시트" },
      { property: "og:title", content: "예측 품목 선택 — AI 시세 예측 · AGDICT" },
      { property: "og:description", content: "AI 시세 예측 화면의 예측 품목 선택 시트" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
