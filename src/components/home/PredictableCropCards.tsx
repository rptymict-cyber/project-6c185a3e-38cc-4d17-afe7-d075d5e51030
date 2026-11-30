import { Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { CropIcon } from "@/components/crop-icon";
import { repository, useTildaData } from "@/features/prediction/data/source";
import { formatKgPrice, homeWeightedAverage, validUnitKg, type HomeAverage } from "@/features/prediction/data/calc";
import { kstShort, md } from "@/features/prediction/data/dates";
import { DATA_MODE, SAMPLE_MODE_LABEL } from "@/features/prediction/data/clock";

function ChangeBadge({ avg }: { avg: HomeAverage }) {
  if (avg.status !== "ok" || avg.pct == null) {
    return (
      <span className="inline-flex whitespace-nowrap rounded-[6px] bg-[#F1F3F5] px-1.5 py-[2px] text-meta font-semibold text-[#868E96]">
        등락 — · 비교 기준 부족
      </span>
    );
  }
  const up = avg.pct > 0;
  const down = avg.pct < 0;
  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-[6px] px-1.5 py-[2px] text-meta font-semibold tabular-nums",
        up ? "bg-[#FDECEC] text-[#E03B3B]" : down ? "bg-[#EAF0FE] text-[#2563EB]" : "bg-[#F1F3F5] text-[#495057]",
      )}
    >
      {md(avg.prevDate!)} 대비 {up ? "▲" : down ? "▼" : ""}
      {up ? "+" : down ? "-" : ""}
      {Math.abs(avg.pct).toFixed(1)}%
    </span>
  );
}

/** 홈 AI 시세 예측: 품목별 선정 시장 거래량 가중평균(원/kg). 이번 UI 구현 기준 산식 */
export function PredictableCropCards() {
  const { status, version } = useTildaData();
  const data = useMemo(() => {
    if (status !== "ready") return null;
    const release = repository.getPublishedRelease();
    const published = release?.release_date ?? null;
    const crops = repository.listCrops().map((crop) => {
      const markets = repository.listMarketsForCrop(crop.crop_id).map((o) => ({
        marketId: o.market.market_id,
        rows: repository.getActualPrices(o.cropMarket.crop_market_id, published),
      }));
      return { crop, avg: homeWeightedAverage(validUnitKg(crop), markets) };
    });
    return { release, crops, latest: repository.getLatestRelease() };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, version]);

  return (
    <section className="mt-5 px-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <h3 className="text-title font-bold text-[#111827]">AI 시세 예측</h3>
          <span className="rounded bg-primary/10 px-1.5 py-0.5 text-meta font-bold text-primary">Beta</span>
        </div>
        <Link to="/prediction" className="flex h-11 shrink-0 items-center gap-0.5 pl-2 text-body font-medium text-[#4B5563]">
          더보기
          <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <p className="-mt-1 text-body text-[#6B7280]">
        {data ? `${data.crops.length}개 품목의 선정 시장 평균가와 AI 전망을 확인해보세요` : "품목별 선정 시장 평균가와 AI 전망을 확인해보세요"}
      </p>
      <p className="mt-1 text-meta text-[#868E96]">
        선정 시장 평균 · 원/kg
        {data?.release ? ` · AI 데이터 기준 ${md(data.release.release_date)}${data.release.completed_at ? ` ${kstShort(data.release.completed_at)?.split(" ")[1]} 적재` : ""}` : ""}
        {DATA_MODE === "sample" ? ` · ${SAMPLE_MODE_LABEL}` : ""}
      </p>

      <div className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 pb-1">
        {status === "error" ? (
          <p className="py-6 text-meta text-[#868E96]">평균가를 불러오지 못했어요.</p>
        ) : !data ? (
          Array.from({ length: 5 }, (_, i) => <div key={i} className="h-[168px] w-[124px] shrink-0 animate-pulse rounded-[10px] bg-[#F1F3F5]" />)
        ) : (
          data.crops.map(({ crop, avg }) => (
            <Link
              key={crop.crop_id}
              to="/prediction"
              search={{ crop: crop.crop_id, entrySource: "home" }}
              className="flex min-h-[168px] w-max min-w-[124px] shrink-0 flex-col items-start overflow-hidden rounded-[10px] bg-[#F5FAF6] px-3 pb-3 pt-3.5 transition-colors active:bg-[#E8F1E8]"
            >
              <CropIcon name={crop.crop_name} size={24} />
              <div className="mt-2 w-full truncate text-body font-bold leading-tight text-[#111827]">{crop.crop_name}</div>
              <div className="mt-2 w-full">
                {avg.status === "ok" ? (
                  <div className="whitespace-nowrap text-subtitle font-bold tabular-nums leading-tight text-primary">
                    {formatKgPrice(avg.avgKg)}
                    <span className="text-meta font-bold">원/kg</span>
                  </div>
                ) : (
                  <div className="text-caption font-bold text-[#868E96]">평균가 준비 중</div>
                )}
                <div className="mt-1 whitespace-nowrap text-meta font-medium leading-tight text-[#6B7280]">
                  {avg.included}/{avg.total}개 시장{avg.date ? ` · ${md(avg.date)} 기준` : ""}
                </div>
              </div>
              <div className="mt-auto w-full whitespace-nowrap pt-3">
                <ChangeBadge avg={avg} />
              </div>
            </Link>
          ))
        )}
      </div>
    </section>
  );
}
