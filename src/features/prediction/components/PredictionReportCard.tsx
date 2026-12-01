import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { LIST_PAGE_SIZE, LoadMoreButton } from "@/components/common/LoadMoreButton";
import { ChevronRight, ExternalLink, FileText } from "lucide-react";
import type { ReportLookup, PredictionRepository } from "../data/repository";
import { safeExternalUrl } from "../data/calc";
import { dotDate, kstFull, md } from "../data/dates";
import type { ArticleRow, ArticleType } from "../data/contract";
import { InlineBadge, SourceUnitNotice } from "./shared";
import type { CropRow } from "../data/contract";

export const ARTICLE_TYPE_LABEL: Record<ArticleType, string> = { MONTHLY: "월간", WEEKLY: "주간", OTHER: "기타" };
export const articleTypeLabel = (t: ArticleType | null) => (t ? ARTICLE_TYPE_LABEL[t] : "기타");

/** 가격 전망: 실제 report_title·summary·작성일 + 상세 리포트 보기 */
export function PredictionReportCard({ lookup, crop }: { lookup: ReportLookup | null; crop: CropRow | null }) {
  if (!lookup) {
    return (
      <div className="rounded-2xl border border-dashed border-[#DEE2E6] bg-white p-4">
        <div className="text-body font-bold text-foreground">가격 전망 리포트</div>
        <p className="mt-1 text-caption text-[#6C757D]">리포트를 준비하고 있어요. 가격 차트는 그대로 확인할 수 있어요.</p>
      </div>
    );
  }
  const { report, owner, isPrevious } = lookup;
  // 작성일과 수정일이 같으면 작성일만
  const edited = report.updated_at && report.updated_at !== report.created_at ? kstFull(report.updated_at) : null;
  return (
    <div className="rounded-2xl border border-[#E9ECEF] bg-white p-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-body font-bold text-foreground">가격 전망 리포트</span>
        {isPrevious ? <InlineBadge tone="amber">이전 기준 리포트</InlineBadge> : null}
      </div>
      <div className="mt-0.5 text-meta text-[#6C757D]">
        작성 {kstFull(report.created_at) ?? "—"}
        {edited ? ` · 수정 ${edited}` : ""}
      </div>
      {isPrevious ? (
        <p className="mt-2 rounded-lg bg-[#FFF9F0] px-2.5 py-1.5 text-meta leading-snug text-[#B35C00]">
          예측 기준일 {md(owner.prediction_base_date)} · {owner.prediction_horizon}일 예측의 리포트예요. 현재 가격과 별개 자료예요.
        </p>
      ) : null}
      <div className="mt-2 text-body-lg font-bold leading-snug text-foreground">{report.report_title}</div>
      {report.report_summary ? (
        <>
          <div className="mt-2">
            <SourceUnitNotice crop={crop} />
          </div>
          {/* 미리보기는 두세 줄만 보이고 전체 원문은 상세 리포트에서 읽는다 (원문 텍스트는 자르거나 바꾸지 않음) */}
          <p className="mt-1.5 line-clamp-3 whitespace-pre-line text-caption leading-relaxed text-[#343A40]">{report.report_summary}</p>
        </>
      ) : null}
      <Link
        to="/prediction/report/$reportId"
        params={{ reportId: report.prediction_report_id }}
        className="mt-3 flex h-11 items-center justify-center gap-1 rounded-xl border border-[#CFE7CF] bg-[#F0F9F0] text-caption font-bold text-[#1F7A50]"
      >
        상세 리포트 보기 <ChevronRight className="h-4 w-4" aria-hidden />
      </Link>
    </div>
  );
}

/** 참고한 보고서: referenced_article_ids → article 가변 목록 (원본 순서, 50개씩 더보기) */
export function ReferencedArticles({ ids, repo }: { ids: string[] | null; repo: PredictionRepository }) {
  const key = ids ? ids.join("|") : "";
  const first = useMemo(
    () => (ids && ids.length ? repo.pageReferencedArticles(ids, { limit: LIST_PAGE_SIZE, offset: 0 }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, repo],
  );
  const [more, setMore] = useState<{ key: string; items: RefItem[]; hasMore: boolean } | null>(null);
  // 대상 리포트(참고자료 목록)가 바뀌면 첫 50개부터 다시 보여준다
  const cur = more && more.key === key ? more : first ? { key, items: first.items, hasMore: first.hasMore } : null;
  const loadMore = () => {
    if (!ids || !cur) return;
    const page = repo.pageReferencedArticles(ids, { limit: LIST_PAGE_SIZE, offset: cur.items.length });
    setMore({ key, items: [...cur.items, ...page.items], hasMore: page.hasMore });
  };
  return (
    <div className="rounded-2xl border border-[#E9ECEF] bg-white p-4">
      <div className="text-body font-bold text-foreground">참고한 보고서</div>
      {!ids || ids.length === 0 || !cur ? (
        <p className="mt-1 text-caption text-[#6C757D]">등록된 참고 보고서가 없어요</p>
      ) : (
        <>
          <ul className="mt-2 space-y-2.5" aria-label="참고한 보고서 목록">
            {cur.items.map(({ id, article: a }, i) => {
              if (!a) return null;
              const url = safeExternalUrl(a.article_url);
              return (
                <li key={`${i}:${id}`} className="border-l-2 border-[#E9ECEF] pl-3">
                  <Link to="/news/$id" params={{ id: a.article_id }} className="text-caption font-semibold leading-snug text-[#343A40] underline-offset-2 hover:underline">
                    {a.article_title}
                  </Link>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-meta text-[#868E96]">
                    <span>{a.article_source ?? "기관 미제공"}</span>·<span>{dotDate(a.published_date)}</span>·<span>{articleTypeLabel(a.article_type)}</span>
                    {url ? (
                      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-semibold text-[#1F7A50]">
                        원문 <ExternalLink className="h-3 w-3" aria-hidden />
                      </a>
                    ) : (
                      <span>원문 링크 없음</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {cur.hasMore ? <LoadMoreButton onClick={loadMore} /> : null}
          {first && first.missingTotal > 0 ? <p className="mt-2 text-meta text-[#B35C00]">일부 보고서 정보를 확인할 수 없어요</p> : null}
        </>
      )}
    </div>
  );
}

type RefItem = { id: string; article: ArticleRow | null };

export function DocIcon({ size = 104 }: { size?: number }) {
  return (
    <div className="grid shrink-0 place-items-center rounded-[14px] bg-[#F0F9F0]" style={{ width: size, height: size }} aria-hidden>
      <FileText className="h-7 w-7 text-[#3A8A3A]" strokeWidth={1.8} />
    </div>
  );
}
