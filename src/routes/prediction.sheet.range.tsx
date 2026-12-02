import { createFileRoute } from "@tanstack/react-router";
import { RangeSheetRoute } from "@/features/prediction/PredictionSheets";

export const Route = createFileRoute("/prediction/sheet/range")({
  validateSearch: (raw: Record<string, unknown>): { date?: string; return?: string } => ({
    ...(typeof raw.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.date) ? { date: raw.date } : {}),
    ...(typeof raw.return === "string" ? { return: raw.return } : {}),
  }),
  component: RangeRoute,
  head: () => ({
    meta: [
      { title: "90% 예측 범위 — AI 시세 예측 · AGDICT" },
      { name: "description", content: "선택한 날짜의 90% 예측 범위 상한·예상 시세·하한" },
      { property: "og:title", content: "90% 예측 범위 — AI 시세 예측 · AGDICT" },
      { property: "og:description", content: "선택한 날짜의 90% 예측 범위 상한·예상 시세·하한" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function RangeRoute() {
  const { date } = Route.useSearch();
  return <RangeSheetRoute date={date} />;
}
