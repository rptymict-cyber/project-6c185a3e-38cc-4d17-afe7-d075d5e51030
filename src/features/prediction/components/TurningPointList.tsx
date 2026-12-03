import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { LIST_PAGE_SIZE, LoadMoreButton } from "@/components/common/LoadMoreButton";
import type { TurningPoint } from "../data/calc";
import { turningLabel } from "../data/calc";
import { korMonthDay } from "../data/dates";

/**
 * 예상 흐름 변화 목록 — 차트의 금색 점과 같은 집합(원본 전환점 전체, 날짜순).
 * 최초 접힘, 50개씩 더보기. 행을 누르면 그 날짜를 차트·선택일 카드·날씨에 함께 선택한다.
 * 차트에서 고른 날짜는 펼쳐진 목록에 선택 표시만 하고 목록을 자동으로 펼치지 않는다.
 * 대상 예측이 바뀌면 부모가 key로 초기화한다.
 */
export function TurningPointList({ points, selectedDate, onSelect }: { points: TurningPoint[]; selectedDate: string | null; onSelect: (date: string) => void }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(LIST_PAGE_SIZE);
  // 흐름 변화가 0개면 영역 전체를 숨긴다 (판단 문구를 새로 만들지 않음)
  if (!points.length) return null;
  const visible = points.slice(0, shown);
  return (
    <div className="mt-2 rounded-xl border border-[#E9ECEF] bg-white">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-caption font-bold text-foreground focus-visible:outline-2 focus-visible:outline-[#2E9E6B]"
      >
        <span>
          예상 흐름 변화 <span className="font-semibold text-[#6C757D]">{points.length}개</span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-[#868E96] transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open ? (
        <div className="border-t border-[#F1F3F5] py-1">
          <ul className="text-meta text-[#495057]" aria-label="예상 흐름 변화 목록">
            {visible.map((p) => {
              const selected = p.date === selectedDate;
              return (
                <li key={p.date}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSelect(p.date)}
                    className={
                      "relative grid min-h-11 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#2E9E6B]" +
                      (selected ? " bg-primary-tint before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-primary" : "")
                    }
                  >
                    <span className={"min-w-0 tabular-nums" + (selected ? " font-bold text-[#1F5C1F]" : " font-semibold")}>{korMonthDay(p.date)} 전후</span>
                    <span className="shrink-0 font-bold text-[#8A6D0B]">{turningLabel(p.type)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {shown < points.length ? <LoadMoreButton className="mx-3 mb-1" onClick={() => setShown((n) => n + LIST_PAGE_SIZE)} /> : null}
        </div>
      ) : null}
    </div>
  );
}
