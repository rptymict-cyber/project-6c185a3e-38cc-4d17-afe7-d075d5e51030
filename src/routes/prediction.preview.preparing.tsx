import { createFileRoute } from "@tanstack/react-router";

/**
 * '예측 준비 중' 칩 시연 경로. 화면은 부모 /prediction이 그리고,
 * 시연 상태(fixture overlay·조건)는 preparingPreview.ts가 경로에 따라 켜고 끈다.
 */
export const Route = createFileRoute("/prediction/preview/preparing")({
  component: () => null,
  head: () => ({
    meta: [
      { title: "AI 시세 예측 — AGDICT" },
      { name: "robots", content: "noindex" },
    ],
  }),
});
