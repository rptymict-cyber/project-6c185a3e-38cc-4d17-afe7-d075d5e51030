import { createFileRoute } from "@tanstack/react-router";
import { QuantitySheetRoute } from "@/features/prediction/PredictionSheets";

export const Route = createFileRoute("/prediction/sheet/quantity")({
  validateSearch: (raw: Record<string, unknown>): { return?: string } =>
    typeof raw.return === "string" ? { return: raw.return } : {},
  component: QuantitySheetRoute,
  head: () => ({
    meta: [
      { title: "출하량·매입량 입력 — AI 시세 예측 · AGDICT" },
      { name: "description", content: "AI 시세 예측 화면의 출하량·매입량 입력 시트" },
      { property: "og:title", content: "출하량·매입량 입력 — AI 시세 예측 · AGDICT" },
      { property: "og:description", content: "AI 시세 예측 화면의 출하량·매입량 입력 시트" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
