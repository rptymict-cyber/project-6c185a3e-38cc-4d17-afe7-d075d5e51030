import type { StatsGradeRow as GradeRow } from "@/features/statistics/statsData";

export function StatsGradeBars({ rows }: { rows: GradeRow[] }) {
  const max = Math.max(...rows.map((r) => r.price), 1);
  return (
    <div className="rounded-[12px] border border-[#E9ECEF] bg-white p-3">
      <h4 className="text-body font-bold text-foreground">등급별 평균가</h4>
      {rows.length === 0 && (
        <p className="mt-3 text-caption text-[#868E96]">표시할 데이터가 없어요</p>
      )}
      <ul className={rows.length === 0 ? "hidden" : "mt-3 space-y-2.5"}>
        {rows.map((r) => {
          const w = Math.max(6, Math.round((r.price / max) * 100));
          return (
            <li key={r.grade} className="flex items-center gap-2">
              <span className="w-8 shrink-0 text-caption font-bold text-[#495057]">{r.grade}</span>
              <div className="relative flex-1">
                <div className="h-6 w-full overflow-hidden rounded-[6px] bg-[#F1F3F5]">
                  <div
                    className="h-full rounded-[6px] bg-[#3A8A3A]"
                    style={{ width: `${w}%` }}
                  />
                </div>
                <span className="absolute left-2 top-1/2 -translate-y-1/2 text-meta font-bold text-white mix-blend-plus-lighter">
                  {Math.round(r.price).toLocaleString()}원/kg
                </span>
              </div>
              <span className="w-12 shrink-0 text-right text-meta font-semibold tabular-nums text-[#6C757D]">
                {r.share}%
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
