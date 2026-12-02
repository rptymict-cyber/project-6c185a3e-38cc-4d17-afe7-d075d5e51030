import { Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { CropIcon } from "@/components/crop-icon";
import { repository, useTildaData } from "@/features/prediction/data/source";
import { formatKg, formatPrice, homeWeightedAverage, validUnitKg, type HomeAverage } from "@/features/prediction/data/calc";
import { korMonthDay } from "@/features/prediction/data/dates";

/** 직전 거래일 대비 등락: 부호만 쓰고 화살표는 쓰지 않는다 (중복 표기 방지) */
export function homeChangeText(pct: number): string {
  const abs = Math.abs(pct).toFixed(1);
  if (abs === "0.0") return "직전 거래일 대비 0.0%";
  return `직전 거래일 대비 ${pct > 0 ? "+" : "−"}${abs}%`;
}

function ChangeBadge({ avg }: { avg: HomeAverage }) {
  if (avg.status !== "ok" || avg.pct == null) return null;
  const flat = Math.abs(avg.pct).toFixed(1) === "0.0";
  const up = !flat && avg.pct > 0;
  const down = !flat && avg.pct < 0;
  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-[6px] px-1.5 py-[2px] text-meta font-semibold tabular-nums",
        up ? "bg-[#FDECEC] text-[#C92A2A]" : down ? "bg-[#EAF0FE] text-[#1D4ED8]" : "bg-[#F1F3F5] text-[#495057]",
      )}
    >
      {homeChangeText(avg.pct)}
    </span>
  );
}

/**
 * 홈 AI 시세 예측: 품목별 선정 시장 거래량 가중평균(원/kg).
 * 집계 시장 수(included/total)와 가중평균 계산은 내부에 보존하고 화면에는 노출하지 않는다.
 */
export function PredictableCropCards() {
  const { status, version } = useTildaData();
  const data = useMemo(() => {
    if (status !== "ready") return null;
    const published = repository.getPublishedRelease()?.release_date ?? null;
    return repository.listCrops().map((crop) => {
      const markets = repository.listMarketsForCrop(crop.crop_id).map((o) => ({
        marketId: o.market.market_id,
        rows: repository.getActualPrices(o.cropMarket.crop_market_id, published),
      }));
      return { crop, avg: homeWeightedAverage(validUnitKg(crop), markets) };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, version]);

  return (
    <section className="mt-5 px-4">
      <div className="flex items-center justify-between">
        <h3 className="text-title font-bold text-[#111827]">AI 시세 예측</h3>
        <Link to="/prediction" className="flex h-11 shrink-0 items-center gap-0.5 pl-2 text-body font-medium text-[#4B5563]">
          더보기
          <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <p className="-mt-1 text-body text-[#6B7280]">품목별 평균 시세와 AI 전망을 확인해보세요</p>
      <p className="mt-1 text-meta text-[#868E96]">주요 도매시장의 거래 가격을 종합한 평균 시세예요</p>

      <div className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 pb-1">
        {status === "error" ? (
          <p className="py-6 text-meta text-[#868E96]">평균 시세를 불러오지 못했어요.</p>
        ) : !data ? (
          Array.from({ length: 5 }, (_, i) => <div key={i} className="h-[168px] w-[124px] shrink-0 animate-pulse rounded-[10px] bg-[#F1F3F5]" />)
        ) : (
          data.map(({ crop, avg }) => (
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
                    {formatPrice(avg.avgKg)}
                    <span className="text-meta font-bold">원/kg</span>
                  </div>
                ) : (
                  <div className="text-caption font-bold text-[#868E96]">평균 시세가 없어요</div>
                )}
                {avg.status === "ok" ? (
                  <div className="mt-1 whitespace-nowrap text-meta font-medium tabular-nums leading-tight text-[#495057]">거래량 합계 {formatKg(avg.volumeKg)}</div>
                ) : null}
                {avg.date ? (
                  <div className="mt-1 whitespace-nowrap text-meta font-medium leading-tight text-[#6B7280]">{korMonthDay(avg.date)} 거래 기준</div>
                ) : null}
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
