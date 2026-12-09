import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { AppHeader } from "@/components/app-header";
import { useStatistics, type PeriodMode } from "@/store/statistics";
import { CROPS, type CropId } from "@/lib/mock/statistics-mock";
import { buildStatsView } from "@/features/statistics/statsData";
import { repository, useTildaData } from "@/features/prediction/data/source";
import { formatPrice } from "@/features/prediction/data/calc";
import { StatsMarketSheet } from "@/components/statistics/StatsMarketSheet";
import { StatsTrendChart } from "@/components/statistics/StatsTrendChart";
import { StatsDonut } from "@/components/statistics/StatsDonut";
import { StatsKpiGroup } from "@/components/statistics/StatsKpiGroup";
import { StatsGradeBars } from "@/components/statistics/StatsGradeBars";
import { FullSelectCard } from "@/components/common/ConditionSelectCard";
import { useCropSelection } from "@/store/cropSelection";
import {
  getCategoryById,
  getItemById,
  getVarietyById,
} from "@/lib/catalog-service";
import { cn } from "@/lib/utils";

// 카탈로그 품목명 → 작물 카드 아이콘(이모지) 조회용. 수치 연결에는 쓰지 않는다.
const ITEM_NAME_TO_CROP_ID: Record<string, CropId> = {
  "사과": "apple", "배": "pear", "포도": "grape", "감귤": "citrus",
  "배추": "cabbage", "상추": "lettuce", "얼갈이배추": "napa",
  "마늘": "garlic", "양파": "onion", "청양고추": "chili", "고추": "chili",
  "무": "radish", "당근": "carrot",
  "감자": "potato", "고구마": "sweetpotato",
  "표고버섯": "shiitake", "팽이버섯": "enoki",
  "쌀": "rice", "보리": "barley", "콩": "soybean", "팥": "redbean",
};

export const Route = createFileRoute("/statistics/")({
  component: StatisticsPage,
  head: () => ({
    meta: [
      { title: "농산물 통계 — AGDICT" },
      {
        name: "description",
        content:
          "작물별 가격·거래량 추이, 주산지·시장 분포, 등급별 평균가를 확인하세요.",
      },
    ],
  }),
});

const PERIOD_TABS: { id: PeriodMode; label: string }[] = [
  { id: "day", label: "일별" },
  { id: "month", label: "월별" },
  { id: "year", label: "연도별" },
];

function fmtDate(iso: string): string {
  const [y = "", m = "", d = ""] = iso.split("-");
  return `${y}.${m}.${d}`;
}

function StatisticsPage() {
  const { markets, period, setMarkets, setPeriod } = useStatistics();
  const { status: dataStatus, version } = useTildaData();
  const [marketOpen, setMarketOpen] = useState(false);

  // 공용 작물 선택 스토어(committed)를 SSOT로 사용.
  const committed = useCropSelection((s) => s.committed);
  const setDraftCategory = useCropSelection((s) => s.setDraftCategory);
  const setDraftItem = useCropSelection((s) => s.setDraftItem);
  const setDraftVariety = useCropSelection((s) => s.setDraftVariety);
  const commitDraft = useCropSelection((s) => s.commitDraft);

  // 최초 진입 시 committed가 비어 있으면 기본 작물(배추)로 seed.
  useEffect(() => {
    if (!committed.itemId) {
      setDraftCategory("10");
      setDraftItem("1001"); // 배추
      setDraftVariety("ALL");
      commitDraft();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 수치는 현재 선택 조건(품목·품종·시장·기간·자료 버전)으로만 만든다. 이전 조건 값은 남기지 않는다.
  const item = committed.itemId ? getItemById(committed.itemId) : undefined;
  const stats = useMemo(
    () =>
      buildStatsView(dataStatus === "ready" ? repository : null, {
        itemId: committed.itemId,
        varietyId: committed.varietyId,
        markets,
        period,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [committed.itemId, committed.varietyId, markets, period, dataStatus, version],
  );
  const cropEmoji = (item && CROPS[ITEM_NAME_TO_CROP_ID[item.name] as CropId]?.emoji) || "🌱";
  const rangeLabel =
    stats.firstDate && stats.lastDate
      ? stats.firstDate === stats.lastDate
        ? `${fmtDate(stats.lastDate)} 거래 기준`
        : `${fmtDate(stats.firstDate)} ~ ${fmtDate(stats.lastDate)} 거래 기준`
      : "—";
  const marketLabel =
    markets.length === 1
      ? markets[0]
      : `${markets[0]} 외 ${markets.length - 1}`;

  // 작물 카드 라벨
  const cropCardLabel = useMemo(() => {
    if (!committed.itemId) return undefined;
    const cat = committed.categoryId
      ? getCategoryById(committed.categoryId)
      : undefined;
    const item = getItemById(committed.itemId);
    const varietyName =
      committed.varietyId && committed.varietyId !== "ALL" && committed.itemId
        ? getVarietyById(committed.itemId, committed.varietyId)?.name
        : "전체 품종";
    const parts = [cat?.name, item?.name, varietyName].filter(Boolean);
    return parts.join(" · ");
  }, [committed]);

  const varietyName =
    committed.varietyId && committed.varietyId !== "ALL" && committed.itemId
      ? getVarietyById(committed.itemId, committed.varietyId)?.name
      : "";

  return (
    <AppShell screenId="STAT-001_통계" header={<AppHeader title="통계" />}>
      {/* Filter bar */}
      <div className="sticky top-[52px] z-20 space-y-2.5 border-b border-[#E9ECEF] bg-white px-4 pb-3 pt-3">
        <div className="grid grid-cols-2 gap-2">
          <FullSelectCard
            icon={<span className="text-subtitle leading-none">{cropEmoji}</span>}
            label="작물"
            value={cropCardLabel}
            placeholder="작물 선택"
            to="/crop-select"
            search={{ from: "statistics", return: "/statistics" }}
          />
          <button
            type="button"
            onClick={() => setMarketOpen(true)}
            className="flex w-full items-center gap-3 rounded-[12px] border border-[#E9ECEF] bg-white px-3 py-3 text-left active:bg-[#F8F9FA]"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#F1F3F5] text-body">
              🏬
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-meta font-medium text-[#868E96]">
                도매시장
              </span>
              <span className="block truncate text-body font-bold text-foreground">
                {marketLabel}
              </span>
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-[#ADB5BD]" />
          </button>
        </div>

        {/* Period segment */}
        <div className="flex items-center gap-1 rounded-full bg-[#F1F3F5] p-1">
          {PERIOD_TABS.map((t) => {
            const active = period === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setPeriod(t.id)}
                className={cn(
                  "min-h-11 flex-1 rounded-full text-caption font-semibold transition-colors",
                  active
                    ? "bg-white text-[#1F5C1F] shadow-sm"
                    : "text-[#6C757D]",
                )}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Body */}
      <div className="px-4 pb-16 pt-4">
        {/* 3-2 추이 카드 (헤드라인 + 타이틀 + 콤보 차트 + 범례를 하나의 카드로 통합) */}
        <section className="rounded-[16px] border border-[#EAECEF] bg-white p-4">
          {/* 1) 현재값 헤드라인 */}
          <div className="text-caption font-medium text-[#868E96]">
            {rangeLabel}
          </div>
          <div className="mt-1 text-body font-bold leading-snug text-foreground">
            <span className="text-[#3A8A3A]">
              {item?.name ?? ""}
              {varietyName ? ` ${varietyName}` : ""}
            </span>{" "}
            평균 가격은{" "}
            <span className="text-subtitle font-black text-foreground tabular-nums">
              {formatPrice(stats.headlineKgPrice)}
            </span>
            원 (kg당)
          </div>

          {/* 2) 차트 타이틀 */}
          <div className="mt-3 flex items-center justify-between">
            <h4 className="text-body font-extrabold text-[#212529]">
              가격 · 거래량 추이
            </h4>
            <span className="text-meta text-[#ADB5BD]">원/kg · 거래량 t</span>
          </div>

          {/* 3) 콤보 차트 + 4) 범례 (StatsTrendChart 내부에서 렌더) */}
          <div className="mt-2">
            <StatsTrendChart points={stats.points} marketIds={markets} />
          </div>
        </section>

        {/* 3-3 비교 KPI 그룹 카드 (기간 토글과 워딩 연동) */}
        <section className="mt-3">
          <StatsKpiGroup kpis={stats.kpis} />
        </section>


        {/* 3-4 주산지 도넛 */}
        <div className="mt-4">
          <StatsDonut title="주산지 비율 (광역)" data={stats.originShare} />
        </div>

        {/* 3-5 도매시장 도넛 */}
        <div className="mt-3">
          <StatsDonut title="도매시장별 거래 비율" data={stats.marketShare} />
        </div>

        {/* 3-6 등급별 평균가 */}
        <div className="mt-3">
          <StatsGradeBars rows={stats.grades} />
        </div>
      </div>

      <StatsMarketSheet
        open={marketOpen}
        onOpenChange={setMarketOpen}
        selected={markets}
        onConfirm={setMarkets}
      />
    </AppShell>
  );
}
