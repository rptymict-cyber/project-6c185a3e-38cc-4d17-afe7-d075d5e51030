import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { repository, useTildaData, loadTilda } from "@/features/prediction/data/source";
import { articleTypeLabel } from "@/features/prediction/components/PredictionReportCard";
import { StateNotice } from "@/features/prediction/components/shared";
import { safeExternalUrl } from "@/features/prediction/data/calc";
import { dotDate } from "@/features/prediction/data/dates";

export const Route = createFileRoute("/news/$id")({
  component: NewsDetailPage,
  head: () => ({
    meta: [
      { title: "공공 보고서 상세 — AGDICT 농업 뉴스" },
      { name: "description", content: "공공 보고서의 발행 기관·발행일·요약과 원문 링크" },
      { property: "og:title", content: "공공 보고서 상세 — AGDICT" },
      { property: "og:description", content: "공공 보고서의 발행 기관·발행일·요약과 원문 링크" },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function NewsDetailPage() {
  const { id } = Route.useParams();
  const { status } = useTildaData();
  const router = useRouter();
  const item = status === "ready" ? repository.getArticle(id) : null;
  const url = safeExternalUrl(item?.article_url);
  const crops = item ? item.crop_ids.map((cid) => repository.getCrop(cid)?.crop_name).filter(Boolean) : [];

  return (
    <AppShell
      screenId="NEWS-002_뉴스상세"
      screenState={item ? "Default" : status === "ready" ? "Empty" : status === "error" ? "Error" : "Loading"}
      header={
        <div className="flex h-12 items-center border-b border-[#F1F3F5] bg-white px-2">
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? router.history.back() : router.navigate({ to: "/news" }))}
            className="grid h-11 w-11 place-items-center rounded-full active:bg-[#F1F3F5]"
            aria-label="뒤로"
          >
            <ChevronLeft className="h-5 w-5 text-foreground" />
          </button>
          <div className="flex-1 text-center text-body font-bold text-foreground">농업 뉴스</div>
          <span className="w-11" />
        </div>
      }
    >
      <article className="px-5 pb-24 pt-4">
        {status === "error" ? (
          <StateNotice tone="warn" title="보고서를 불러오지 못했어요" action={<button type="button" onClick={() => void loadTilda(true)} className="h-10 rounded-lg bg-[#3A8A3A] px-4 text-caption font-bold text-white">다시 시도</button>} />
        ) : status !== "ready" ? (
          <div className="h-48 animate-pulse rounded-2xl bg-[#F1F3F5]" role="status" aria-label="불러오는 중" />
        ) : !item ? (
          <StateNotice
            title="보고서를 찾을 수 없어요"
            action={
              <Link to="/news" className="inline-flex h-10 items-center rounded-lg bg-[#3A8A3A] px-4 text-caption font-bold text-white">
                목록으로
              </Link>
            }
          />
        ) : (
          <>
            <span className="inline-flex rounded-md bg-[#3A8A3A1A] px-2 py-0.5 text-meta font-bold text-[#3A8A3A]">
              공공 보고서 · {articleTypeLabel(item.article_type)}
            </span>
            <h1 className="mt-2.5 text-heading font-black leading-[1.4] text-foreground">{item.article_title}</h1>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl bg-[#F8F9FA] px-3 py-2.5 text-meta text-[#495057]">
              <dt className="text-[#868E96]">발행 기관</dt>
              <dd className="font-semibold">{item.article_source ?? "—"}</dd>
              <dt className="text-[#868E96]">발행일</dt>
              <dd className="font-semibold">{dotDate(item.published_date)}</dd>
              <dt className="text-[#868E96]">발행 주기</dt>
              <dd className="font-semibold">{articleTypeLabel(item.article_type)}</dd>
              {crops.length ? (
                <>
                  <dt className="text-[#868E96]">관련 품목</dt>
                  <dd className="font-semibold">{crops.join(", ")}</dd>
                </>
              ) : null}
            </dl>
            {item.article_summary ? <p className="mt-4 whitespace-pre-line text-body leading-[1.8] text-[#343A40]">{item.article_summary}</p> : null}
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 flex h-12 items-center justify-center gap-1 rounded-xl bg-[#2E9E6B] text-body font-bold text-white active:bg-[#1F7A50]"
              >
                원문 보기 <ExternalLink className="h-4 w-4" aria-hidden />
              </a>
            ) : (
              <p className="mt-5 rounded-xl bg-[#F8F9FA] px-3 py-3 text-center text-caption font-semibold text-[#868E96]">원문 링크 없음</p>
            )}
            <p className="mt-3 text-meta leading-snug text-[#868E96]">원문은 발행 기관 사이트에서 확인해주세요. 본문은 이용 범위 확인 전이라 앱에 싣지 않아요.</p>
          </>
        )}
      </article>
    </AppShell>
  );
}
