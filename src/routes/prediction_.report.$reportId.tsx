import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { repository, useTildaData, loadTilda } from "@/features/prediction/data/source";
import { MarkdownView, SourceUnitNotice, StateNotice, InlineBadge } from "@/features/prediction/components/shared";
import { ReferencedArticles } from "@/features/prediction/components/PredictionReportCard";
import { kstFull, md } from "@/features/prediction/data/dates";
import type { TrendDirection } from "@/features/prediction/data/contract";

const TREND_LABEL: Record<TrendDirection, string> = { UP: "상승", FLAT: "보합", DOWN: "하락" };

export const Route = createFileRoute("/prediction_/report/$reportId")({
  component: ReportPage,
  head: () => ({
    meta: [
      { title: "상세 예측 리포트 — AI 시세 예측 · AGDICT" },
      { name: "description", content: "품목·도매시장·기간별 AI 상세 예측 리포트 원문과 참고 자료" },
      { property: "og:title", content: "상세 예측 리포트 — AGDICT" },
      { property: "og:description", content: "품목·도매시장·기간별 AI 상세 예측 리포트 원문과 참고 자료" },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function ReportPage() {
  const { reportId } = Route.useParams();
  const { status } = useTildaData();
  const router = useRouter();
  const data = status === "ready" ? repository.getReportById(reportId) : null;

  const header = (
    <div className="sticky top-0 z-30 flex h-12 items-center border-b border-[#F1F3F5] bg-white px-2">
      <button
        type="button"
        onClick={() => (window.history.length > 1 ? router.history.back() : router.navigate({ to: "/prediction" }))}
        className="grid h-11 w-11 place-items-center rounded-full active:bg-[#F1F3F5]"
        aria-label="뒤로"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <h1 className="flex-1 text-center text-body font-bold text-foreground">상세 예측 리포트</h1>
      <span className="w-11" />
    </div>
  );

  return (
    <AppShell screenId="상세예측리포트(DS ID 미배정)" screenState={data ? "Default" : status === "ready" ? "Empty" : status === "error" ? "Error" : "Loading"} header={header}>
      <article className="px-5 pb-24 pt-4">
        {status === "error" ? (
          <StateNotice tone="warn" title="리포트를 불러오지 못했어요" action={<button type="button" onClick={() => void loadTilda(true)} className="h-10 rounded-lg bg-[#3A8A3A] px-4 text-caption font-bold text-white">다시 시도</button>} />
        ) : status !== "ready" ? (
          <div className="space-y-3" role="status" aria-label="불러오는 중">
            <div className="h-8 animate-pulse rounded bg-[#F1F3F5]" />
            <div className="h-64 animate-pulse rounded-2xl bg-[#F1F3F5]" />
          </div>
        ) : !data ? (
          <StateNotice
            title="리포트를 찾을 수 없어요"
            description="링크가 잘못되었거나 더 이상 제공되지 않는 리포트예요."
            action={
              <Link to="/prediction" className="inline-flex h-10 items-center rounded-lg bg-[#3A8A3A] px-4 text-caption font-bold text-white">
                AI 시세 예측으로
              </Link>
            }
          />
        ) : (
          <>
            <h2 className="text-heading font-black leading-[1.4] text-foreground">{data.report.report_title}</h2>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl bg-[#F8F9FA] px-3 py-2.5 text-meta text-[#495057]">
              <dt className="text-[#868E96]">품목</dt>
              <dd className="font-semibold">{data.crop?.crop_name ?? "—"}</dd>
              <dt className="text-[#868E96]">시장</dt>
              <dd className="font-semibold">{data.market?.market_name ?? "—"}</dd>
              <dt className="text-[#868E96]">기간</dt>
              <dd className="font-semibold">{data.owner ? `${data.owner.prediction_horizon}일` : "—"}</dd>
              <dt className="text-[#868E96]">예측 기준일</dt>
              <dd className="font-semibold">{data.owner ? md(data.owner.prediction_base_date) : "—"}</dd>
              <dt className="text-[#868E96]">작성</dt>
              <dd className="font-semibold">{kstFull(data.report.created_at) ?? "—"}</dd>
              {data.report.updated_at && data.report.updated_at !== data.report.created_at ? (
                <>
                  <dt className="text-[#868E96]">수정</dt>
                  <dd className="font-semibold">{kstFull(data.report.updated_at)}</dd>
                </>
              ) : null}
            </dl>
            {data.owner ? (
              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-meta text-[#495057]">
                <InlineBadge>추세 {data.owner.trend_direction ? TREND_LABEL[data.owner.trend_direction] : "정보 없음"}</InlineBadge>
                {data.owner.trend_summary ? <span>{data.owner.trend_summary}</span> : null}
              </div>
            ) : null}
            {data.report.report_summary ? (
              <p className="mt-3 rounded-xl border border-[#D8E9E0] bg-[#F3FAF6] px-3 py-2.5 text-caption leading-relaxed text-[#2c6444]">{data.report.report_summary}</p>
            ) : null}
            <div className="mt-3">
              <SourceUnitNotice crop={data.crop} />
            </div>
            <div className="mt-2">
              {data.report.report_content ? <MarkdownView source={data.report.report_content} /> : <p className="text-caption text-[#6C757D]">본문이 제공되지 않았어요.</p>}
            </div>
            <div className="mt-5">
              <ReferencedArticles ids={data.report.referenced_article_ids} repo={repository} />
            </div>
            <p className="mt-4 text-meta leading-snug text-[#868E96]">AI 예측은 참고용이며 실제 가격과 다를 수 있어요.</p>
          </>
        )}
      </article>
    </AppShell>
  );
}
