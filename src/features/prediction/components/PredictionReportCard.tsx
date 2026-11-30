import { Link } from "@tanstack/react-router";
import { ChevronRight, ExternalLink, FileText } from "lucide-react";
import type { ReportLookup, PredictionRepository } from "../data/repository";
import { safeExternalUrl } from "../data/calc";
import { dotDate, kstFull, md } from "../data/dates";
import type { ArticleType } from "../data/contract";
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
        <p className="mt-1 text-caption text-[#6C757D]">리포트 준비 중 — 가격 차트는 그대로 확인할 수 있어요.</p>
      </div>
    );
  }
  const { report, owner, isPrevious } = lookup;
  const written = kstFull(report.updated_at ?? report.created_at);
  return (
    <div className="rounded-2xl border border-[#E9ECEF] bg-white p-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-body font-bold text-foreground">가격 전망 리포트</span>
        {isPrevious ? <InlineBadge tone="amber">이전 기준 리포트</InlineBadge> : null}
      </div>
      <div className="mt-0.5 text-meta text-[#868E96]">
        작성 {kstFull(report.created_at) ?? "—"}
        {report.updated_at ? ` · 수정 ${written}` : ""}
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
          <p className="mt-2 whitespace-pre-line text-caption leading-relaxed text-[#343A40]">{report.report_summary}</p>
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

/** AI가 참고한 자료: referenced_article_ids → article 가변 목록 */
export function ReferencedArticles({ ids, repo }: { ids: string[] | null; repo: PredictionRepository }) {
  const res = ids ? repo.resolveArticles(ids) : { found: [], missing: 0 };
  return (
    <div className="rounded-2xl border border-[#E9ECEF] bg-white p-4">
      <div className="text-body font-bold text-foreground">AI가 참고한 자료</div>
      {!ids || ids.length === 0 ? (
        <p className="mt-1 text-caption text-[#6C757D]">등록된 참고자료가 없어요</p>
      ) : (
        <>
          <ul className="mt-2 space-y-2.5">
            {res.found.map((a) => {
              const url = safeExternalUrl(a.article_url);
              return (
                <li key={a.article_id} className="border-l-2 border-[#E9ECEF] pl-3">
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
          {res.missing > 0 ? <p className="mt-2 text-meta text-[#B35C00]">일부 참고자료 정보를 확인할 수 없어요</p> : null}
        </>
      )}
    </div>
  );
}

export function DocIcon({ size = 104 }: { size?: number }) {
  return (
    <div className="grid shrink-0 place-items-center rounded-[14px] bg-[#F0F9F0]" style={{ width: size, height: size }} aria-hidden>
      <FileText className="h-7 w-7 text-[#3A8A3A]" strokeWidth={1.8} />
    </div>
  );
}
