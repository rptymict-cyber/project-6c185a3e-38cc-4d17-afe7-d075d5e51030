import { PredictionSheetFrame, SheetCloseButton } from "./PredictionSheetFrame";
import type { DayState } from "../data/calc";
import { formatKgPrice, formatPrice, formatWon, pricePerKg, totalAmount } from "../data/calc";
import { mdDow } from "../data/dates";

/** 같은 날짜의 원본 price_90 하한/중앙값/상한을 차트·툴팁과 동일하게 환산 (price_90이 없으면 50%로 대체하지 않음) */
export function PredictionRangeDetailSheet({
  open,
  onOpenChange,
  date,
  day,
  unitKg,
  quantityKg,
  isFarmer,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  date: string | null;
  day: DayState;
  unitKg: number | null;
  quantityKg: number | null;
  isFarmer: boolean;
}) {
  const rows =
    day.kind === "forecast" && day.p90
      ? [
          { key: "hi", title: "상한", raw: day.p90[1], strong: false },
          { key: "mid", title: "예상 시세", raw: day.median, strong: true },
          { key: "lo", title: "하한", raw: day.p90[0], strong: false },
        ]
      : day.kind === "forecast"
        ? [{ key: "mid", title: "예상 시세", raw: day.median, strong: true }]
        : [];

  return (
    <PredictionSheetFrame
      open={open}
      onOpenChange={onOpenChange}
      title="90% 예측 범위"
      footer={<SheetCloseButton onClick={() => onOpenChange(false)} />}
    >
      <div className="px-5 pb-4 pt-2">
        {date ? (
          <span className="inline-flex items-center rounded-full border border-[#CFE7CF] bg-[#EAF7F0] px-3 py-1.5 text-meta font-bold text-[#1F5C1F]">
            {mdDow(date)} 기준
          </span>
        ) : null}
        <p className="mt-2 text-meta leading-[1.55] text-[#495057]">90% 예측 범위는 AI가 추정한 가격 구간(하한~상한)이에요. 실제 가격은 이 범위를 벗어날 수 있고, 가격은 원/kg 기준이에요.</p>

        {day.kind === "closed" ? (
          <p className="mt-3 rounded-xl bg-[#F8F9FA] px-3 py-2.5 text-caption text-[#495057]">휴장일이라 예측 가격과 범위가 없어요.</p>
        ) : day.kind !== "forecast" ? (
          <p className="mt-3 rounded-xl bg-[#F8F9FA] px-3 py-2.5 text-caption text-[#495057]">이 날짜의 예측 정보가 없어요</p>
        ) : (
          <>
            <div className="mt-3 space-y-2">
              {rows.map((r) => (
                <div
                  key={r.key}
                  className={"flex items-center gap-2.5 rounded-[14px] px-3 py-[11px] " + (r.strong ? "border-2 border-[#2E9E6B] bg-[#F4FBF7]" : "border border-[#E9ECEF] bg-white")}
                >
                  <span className="min-w-0 flex-1 text-body font-bold text-foreground">{r.title}</span>
                  <div className="shrink-0 text-right">
                    <div className="text-body-lg font-bold tabular-nums text-foreground">{formatPrice(pricePerKg(r.raw, unitKg))}원/kg</div>
                    <div className="text-meta tabular-nums text-[#868E96]">
                      {quantityKg != null ? `${formatKgPrice(quantityKg)}kg · ${formatWon(totalAmount(r.raw, quantityKg, unitKg))}` : "수량 입력 필요"}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {!day.p90 ? <p className="mt-2 text-meta text-[#868E96]">이 날짜는 범위 정보가 없어요.</p> : null}
            <div className="mt-3 rounded-xl bg-[#F8F9FA] px-3 py-2.5 text-meta leading-[1.5] text-[#495057]">
              금액은 {isFarmer ? "출하량" : "매입량"} 기준 {isFarmer ? "예상 판매금액" : "예상 매입액"}이에요. 예상 시세 기준이라 물류비·수수료·보관비는 반영되지 않았어요.
            </div>
          </>
        )}
      </div>
    </PredictionSheetFrame>
  );
}
