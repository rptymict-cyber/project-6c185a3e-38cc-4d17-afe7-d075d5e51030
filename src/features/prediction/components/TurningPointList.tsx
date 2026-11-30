import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { TurningPoint } from "../data/calc";
import { TURNING_LABEL } from "../data/calc";
import { mdDow } from "../data/dates";

/** 모든 제공 전환점을 펼쳐 볼 수 있는 목록 (차트 텍스트는 앞 4개만) */
export function TurningPointList({ points }: { points: TurningPoint[] }) {
  const [open, setOpen] = useState(false);
  if (!points.length) return <p className="mt-2 text-meta text-[#868E96]">이 기간에 제공된 전환점이 없어요.</p>;
  return (
    <div className="mt-2 rounded-xl border border-[#E9ECEF] bg-white">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-11 w-full items-center justify-between px-3 text-caption font-bold text-foreground"
      >
        전체 전환점 {points.length}개
        <ChevronDown className={`h-4 w-4 text-[#868E96] transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open ? (
        <ul className="border-t border-[#F1F3F5] px-3 py-2 text-meta text-[#495057]">
          {points.map((p) => (
            <li key={p.date} className="flex justify-between py-1">
              <span>{mdDow(p.date)}</span>
              <span className="font-bold">{p.type ? TURNING_LABEL[p.type] : "유형 미제공"}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
