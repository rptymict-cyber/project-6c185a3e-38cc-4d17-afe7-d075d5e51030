import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { repository, useTildaData } from "@/features/prediction/data/source";
import { articleTypeLabel, DocIcon } from "@/features/prediction/components/PredictionReportCard";
import { dotDate } from "@/features/prediction/data/dates";
import type { ArticleRow } from "@/features/prediction/data/contract";

/** 홈 농업 뉴스: /news와 같은 article 데이터·정렬의 최근 5건 (공공 보고서) */
export function HomeAgriNewsSection() {
  const { status, version } = useTildaData();
  const [items, setItems] = useState<ArticleRow[]>([]);
  useEffect(() => {
    if (status === "ready") setItems(repository.listArticles({ limit: 5, offset: 0 }).items);
  }, [status, version]);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const onScroll = () => {
      const w = el.clientWidth;
      if (w === 0) return;
      setActive(Math.min(items.length - 1, Math.max(0, Math.round(el.scrollLeft / w))));
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [items.length]);

  return (
    <div className="mx-4 mt-5">
      <div className="flex items-center justify-between">
        <h3 className="text-title font-bold text-[#111827]">농업 뉴스</h3>
        <Link to="/news" className="flex h-11 items-center gap-0.5 pl-2 text-body font-medium text-[#4B5563]">
          더보기
          <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <section className="mt-3 rounded-2xl border border-[#E8EEE8] bg-white p-4 shadow-[0_4px_16px_rgba(15,23,42,0.04)]">
        {status !== "ready" ? (
          <div className={cn("h-[108px] rounded-xl", status === "error" ? "grid place-items-center text-meta text-[#868E96]" : "animate-pulse bg-[#F1F3F5]")}>
            {status === "error" ? "공공 보고서를 불러오지 못했어요" : null}
          </div>
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-caption text-[#868E96]">등록된 공공 보고서가 없어요</p>
        ) : (
          <>
            <div ref={scrollerRef} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto">
              {items.map((n) => (
                <div key={n.article_id} className="w-full shrink-0 snap-center">
                  <Link to="/news/$id" params={{ id: n.article_id }} className="flex items-start gap-3 active:opacity-80">
                    <DocIcon size={88} />
                    <div className="min-w-0 flex-1">
                      <span className="inline-block rounded-md bg-[#3A8A3A1A] px-2 py-0.5 text-meta font-bold text-[#3A8A3A]">
                        공공 보고서 · {articleTypeLabel(n.article_type)}
                      </span>
                      <div className="mt-1.5 line-clamp-2 text-body-lg font-bold leading-snug text-[#111827]">{n.article_title}</div>
                      {n.article_summary ? <p className="mt-1 line-clamp-2 text-body leading-[1.5] text-[#6B7280]">{n.article_summary}</p> : null}
                      <div className="mt-1.5 text-meta text-[#9CA3AF]">
                        {n.article_source ?? "기관 미제공"} · {dotDate(n.published_date)}
                      </div>
                    </div>
                  </Link>
                </div>
              ))}
            </div>
            <div className="mt-3 flex justify-end gap-1.5" aria-hidden>
              {items.map((_, i) => (
                <span key={i} className={cn("h-1.5 rounded-full transition-all", i === active ? "w-4 bg-[#3A8A3A]" : "w-1.5 bg-[#E5E7EB]")} />
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
