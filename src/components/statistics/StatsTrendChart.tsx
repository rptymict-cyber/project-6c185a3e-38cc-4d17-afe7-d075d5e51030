import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TooltipProps } from "recharts";
import type { StatsTrendPoint } from "@/features/statistics/statsData";

const VOLUME_BAR = "#A7B4E0";
const PRICE_COLORS = ["#3A8A3A", "#2F80ED", "#E8892B", "#9B59B6", "#16A085"];
const GRID = "#F1F3F5";
const AXIS_LABEL = "#ADB5BD";

export function StatsTrendChart({
  points, marketIds,
}: {
  points: StatsTrendPoint[];
  marketIds: string[];
}) {
  const series = marketIds.map((id, i) => ({ id, color: PRICE_COLORS[i % PRICE_COLORS.length] }));
  // 점이 많으면(일별 자료 전체 범위) 점·막대가 서로 덮이지 않게 점은 숨기고 막대 폭은 자동으로 둔다
  const dense = points.length > 40;
  return (
    <div className="w-full">
      <div className="relative h-[260px] w-full">
        {points.length === 0 && (
          <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center text-caption text-[#868E96]">
            표시할 데이터가 없어요
          </div>
        )}
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 12, fill: AXIS_LABEL }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={16} />
            <YAxis yAxisId="p" tick={{ fontSize: 12, fill: AXIS_LABEL }} axisLine={false} tickLine={false} width={44}
                   tickFormatter={(v: number) => v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(v)} />
            <YAxis yAxisId="v" orientation="right" tick={{ fontSize: 12, fill: AXIS_LABEL }} axisLine={false} tickLine={false} width={30}
                   tickFormatter={(v: number) => `${Number(v.toFixed(1))}t`} />
            <Tooltip content={<TrendTooltip series={series} />} cursor={{ stroke: "#3A8A3A", strokeDasharray: "3 3" }} />
            <Bar yAxisId="v" dataKey="volume" fill={VOLUME_BAR} {...(dense ? {} : { barSize: 10 })} radius={[2, 2, 0, 0]} name="거래량" />
            {series.map((s) => (
              <Line key={s.id} yAxisId="p" type="monotone" dataKey={s.id} stroke={s.color} strokeWidth={dense ? 1.6 : 2.4}
                    dot={dense ? false : { r: 2.6, strokeWidth: 0, fill: s.color }} activeDot={{ r: 3.8 }} name={s.id} isAnimationActive={false} />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 px-2">
        <li className="inline-flex items-center gap-1.5 text-meta text-[#495057]">
          <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: VOLUME_BAR }} />
          거래량
        </li>
        {series.map((s) => (
          <li key={s.id} className="inline-flex items-center gap-1.5 text-meta text-[#495057]">
            <span className="h-[2.5px] w-3.5 rounded-full" style={{ background: s.color }} />
            {s.id}
          </li>
        ))}
      </ul>
    </div>
  );
}

function TrendTooltip({ active, payload, series }: TooltipProps<number, string> & {
  series: { id: string; color: string }[];
}) {
  if (!active || !payload?.length) return null;
  const date = (payload[0]?.payload as StatsTrendPoint | undefined)?.date ?? "";
  const vol = payload.find((p) => p.dataKey === "volume")?.value as number | undefined;
  const rows = series
    .map((s) => ({ s, v: payload.find((p) => p.dataKey === s.id)?.value as number | undefined }))
    .filter((r): r is { s: { id: string; color: string }; v: number } => typeof r.v === "number")
    .sort((a, b) => b.v - a.v);
  return (
    <div className="rounded-[10px] border border-[#E9ECEF] bg-white px-3 py-2 text-meta shadow-lg">
      <div className="mb-1 text-meta font-semibold text-[#868E96]">{date.replaceAll("-", ".")}</div>
      <ul className="space-y-0.5">
        {rows.map(({ s, v }) => (
          <li key={s.id} className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
              <span className="font-semibold">{s.id}</span>
            </span>
            <span className="tabular-nums font-bold">{Math.round(v).toLocaleString()}<span className="ml-0.5 text-meta font-medium text-[#868E96]">원/kg</span></span>
          </li>
        ))}
      </ul>
      {typeof vol === "number" && (
        <div className="mt-1.5 border-t border-[#F1F3F5] pt-1 text-meta">
          <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: VOLUME_BAR }}>
            <span className="h-2 w-2 rounded-sm" style={{ background: VOLUME_BAR }} />
            거래량 {vol.toLocaleString(undefined, { maximumFractionDigits: 2 })}t
          </span>
        </div>
      )}
    </div>
  );
}
