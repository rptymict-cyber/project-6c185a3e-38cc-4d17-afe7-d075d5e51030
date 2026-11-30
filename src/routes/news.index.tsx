import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { AppHeader } from "@/components/app-header";
import { LIST_PAGE_SIZE, LoadMoreButton } from "@/components/common/LoadMoreButton";
import { repository, useTildaData, loadTilda } from "@/features/prediction/data/source";
import { articleTypeLabel, DocIcon } from "@/features/prediction/components/PredictionReportCard";
import { StateNotice } from "@/features/prediction/components/shared";
import { dotDate } from "@/features/prediction/data/dates";
import type { ArticleRow } from "@/features/prediction/data/contract";

export const Route = createFileRoute("/news/")({
  component: NewsPage,
  head: () => ({
    meta: [
      { title: "농업 뉴스 · 공공 보고서 — AGDICT" },
      { name: "description", content: "농산물 관련 공공 보고서(월간·주간 관측 등)를 발행일 순으로 확인하세요." },
      { property: "og:title", content: "농업 뉴스 · 공공 보고서 — AGDICT" },
      { property: "og:description", content: "농산물 관련 공공 보고서를 확인해보세요." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function NewsPage() {
  const { status, version } = useTildaData();
  const [items, setItems] = useState<ArticleRow[]>([]);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    if (status !== "ready") return;
    const page = repository.listArticles({ limit: LIST_PAGE_SIZE, offset: 0 });
    setItems(page.items);
    setHasMore(page.hasMore);
  }, [status, version]);

  const loadMore = () => {
    const page = repository.listArticles({ limit: LIST_PAGE_SIZE, offset: items.length });
    setItems((prev) => [...prev, ...page.items]);
    setHasMore(page.hasMore);
  };

  return (
    <AppShell screenId="NEWS-001_농업뉴스" screenState={status === "ready" ? (items.length ? "Default" : "Empty") : status === "error" ? "Error" : "Loading"} header={<AppHeader title="농업 뉴스" showRefresh={false} />}>
      <section className="bg-[#EAF5EA] px-5 pb-6 pt-6">
        <h2 className="text-display font-black leading-[1.2] text-foreground">농업 뉴스</h2>
        <p className="mt-2 text-body leading-[1.55] text-[#495057]">농산물 관련 공공 보고서를 확인해보세요</p>
      </section>

      <div className="px-4 pb-24 pt-4">
        {status === "error" ? (
          <StateNotice tone="warn" title="공공 보고서를 불러오지 못했어요" action={<button type="button" onClick={() => void loadTilda(true)} className="h-10 rounded-lg bg-[#3A8A3A] px-4 text-caption font-bold text-white">다시 시도</button>} />
        ) : status !== "ready" ? (
          <div className="space-y-3" role="status" aria-label="불러오는 중">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="h-[112px] animate-pulse rounded-2xl bg-[#F1F3F5]" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <StateNotice title="등록된 공공 보고서가 없어요" />
        ) : (
          <>
            <ul className="space-y-3">
              {items.map((n) => (
                <li key={n.article_id}>
                  <Link
                    to="/news/$id"
                    params={{ id: n.article_id }}
                    className="flex items-stretch gap-3 rounded-2xl border border-[#EEF0F2] bg-white p-3 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_4px_12px_-2px_rgba(16,24,40,0.06)] active:bg-[#F8F9FA]"
                  >
                    <DocIcon size={88} />
                    <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                      <div className="min-w-0">
                        <div className="text-caption font-bold text-[#3A8A3A]">공공 보고서 · {articleTypeLabel(n.article_type)}</div>
                        <div className="mt-1 line-clamp-2 text-body font-bold leading-snug text-foreground">{n.article_title}</div>
                        {n.article_summary ? <p className="mt-1 line-clamp-2 text-caption leading-[1.5] text-[#6C757D]">{n.article_summary}</p> : null}
                      </div>
                      <div className="mt-1.5 text-meta text-[#868E96]">
                        {n.article_source ?? "기관 미제공"} · {dotDate(n.published_date)}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 self-center text-[#ADB5BD]" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
            {hasMore ? <LoadMoreButton onClick={loadMore} /> : null}
          </>
        )}
      </div>
    </AppShell>
  );
}
