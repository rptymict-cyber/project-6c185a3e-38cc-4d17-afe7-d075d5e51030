import { createFileRoute, useRouter } from "@tanstack/react-router";
import { Database, Clock, Scale, Gavel } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { DetailHeader } from "@/components/detail-header";
import type { ComponentType } from "react";
import { useBackTo } from "@/hooks/useBackTo";

export const Route = createFileRoute("/data-guide")({
  component: DataGuidePage,
  head: () => ({
    meta: [
      { title: "데이터 기준 안내 — AGDICT" },
      {
        name: "description",
        content:
          "AGDICT 시세 데이터의 출처, 기준일, 가격 단위, 경매일 기준 표시 규칙을 안내합니다.",
      },
    ],
  }),
});

type GuideItem = {
  Icon: ComponentType<{ className?: string }>;
  title: string;
  body: string;
};

const items: GuideItem[] = [
  {
    Icon: Database,
    title: "데이터 출처",
    body: "AI 시세 예측과 연결된 실제 시세는 틸다 제공 자료를 사용하며, 공공 보고서는 각 발행 기관의 자료를 확인할 수 있어요.",
  },
  {
    Icon: Clock,
    title: "기준일 및 갱신 기준",
    body: "화면에 표시된 거래일과 갱신 기준을 확인해주세요. 휴장이나 거래 여부에 따라 최근 거래일과 조회일이 다를 수 있어요.",
  },
  {
    Icon: Scale,
    title: "가격 단위",
    body: "가격은 원본 거래 단위와 무게를 확인해 원/kg으로 환산해요. 선택 단위 가격은 해당 무게를 기준으로 계산하며, 가격은 정수로, 등락률은 소수점 한 자리로 표시해요.",
  },
  {
    Icon: Gavel,
    title: "경매일 기준 표시",
    body: "실제 시세의 거래일과 예측의 기준일·대상일은 서로 달라요. 각 화면에 표시된 기준일을 확인해주세요.",
  },
];

function DataGuidePage() {
  const router = useRouter();
  const goBack = useBackTo("/settings");
  return (
    <AppShell screenId="SET-002_데이터안내"
      header={
        <DetailHeader
          title="데이터 기준 안내"
          onBack={() => goBack()}
        />
      }
    >
      <div className="px-4 pb-16 pt-4">
        <p className="mb-4 text-body leading-relaxed text-[#495057]">
          화면별 데이터 출처와 가격 단위, 기준일을 확인해주세요.
        </p>
        <ul className="grid gap-2.5">
          {items.map((it) => (
            <li
              key={it.title}
              className="flex gap-3 rounded-2xl border border-[#E9ECEF] bg-white p-4"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#F1F8F1] text-primary">
                <it.Icon className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-body font-bold text-foreground">
                  {it.title}
                </h2>
                <p className="mt-1 text-caption leading-relaxed text-[#6C757D]">
                  {it.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-meta leading-relaxed text-[#868E96]">
          공공 보고서의 원문 출처는 각 발행 기관을 확인해주세요.
        </p>
      </div>
    </AppShell>
  );
}
