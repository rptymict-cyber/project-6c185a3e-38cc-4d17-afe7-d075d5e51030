import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { LIST_PAGE_SIZE, LoadMoreButton } from "@/components/common/LoadMoreButton";
import type { TurningPoint } from "../data/calc";
import { TURNING_LABEL } from "../data/calc";
import { mdDow } from "../data/dates";

/**
 * 모든 제공 전환점을 펼쳐 볼 수 있는 목록 (차트 텍스트는 앞 4개만).
 * 50개씩 보여주고 더보기로 이어서 표시한다. 대상 예측이 바뀌면 부모가 key로 초기화한다.
 */
export function TurningPointList({ points }: { points: TurningPoint[] }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(LIST_PAGE_SIZE);
  if (!points.length) return <p className="mt-2 text-meta text-[#868E96]">이 기간에 제공된 전환점이 없어요.</p>;
  const visible = points.slice(0, shown);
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
        <div className="border-t border-[#F1F3F5] px-3 py-2">
          <ul className="text-meta text-[#495057]" aria-label="전환점 목록">
            {visible.map((p) => (
              <li key={p.date} className="flex justify-between py-1">
                <span>{mdDow(p.date)}</span>
                <span className="font-bold">{p.type ? TURNING_LABEL[p.type] : "유형 미제공"}</span>
              </li>
            ))}
          </ul>
          {shown < points.length ? <LoadMoreButton className="mb-1" onClick={() => setShown((n) => n + LIST_PAGE_SIZE)} /> : null}
        </div>
      ) : null}
    </div>
  );
}
