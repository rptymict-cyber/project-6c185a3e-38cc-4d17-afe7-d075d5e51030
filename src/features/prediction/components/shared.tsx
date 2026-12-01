import { Component, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AlertCircle, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { safeExternalUrl, sourceUnitNotice } from "../data/calc";
import type { CropRow } from "../data/contract";

/** 상태 안내 (숫자/색만으로 상태를 전달하지 않도록 항상 문구 포함) */
export function StateNotice({
  title,
  description,
  tone = "neutral",
  action,
  className,
}: {
  title: string;
  description?: ReactNode;
  tone?: "neutral" | "warn";
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        "rounded-2xl border px-4 py-4 text-center",
        tone === "warn" ? "border-[#FFE3BF] bg-[#FFF9F0]" : "border-dashed border-[#DEE2E6] bg-white",
        className,
      )}
    >
      <div className="flex items-center justify-center gap-1.5 text-body font-bold text-foreground">
        {tone === "warn" ? <AlertCircle className="h-4 w-4 text-[#E8590C]" aria-hidden /> : null}
        {title}
      </div>
      {description ? <div className="mt-1 text-meta leading-snug text-[#6C757D]">{description}</div> : null}
      {action ? <div className="mt-3 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function InlineBadge({ children, tone = "grey" }: { children: ReactNode; tone?: "grey" | "green" | "amber" }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-meta font-bold",
        tone === "green" && "bg-[#E7F5EE] text-[#1F7A50]",
        tone === "amber" && "bg-[#FFF4E6] text-[#B35C00]",
        tone === "grey" && "bg-[#F1F3F5] text-[#495057]",
      )}
    >
      {children}
    </span>
  );
}

/** 원문(리포트·추천 본문) 영역 위에 붙이는 간결한 단위 안내. 원문 숫자·포장단위는 바꾸지 않는다 */
export function SourceUnitNotice({ crop, subject }: { crop: Pick<CropRow, "trade_unit" | "trade_unit_kg"> | null; subject?: string }) {
  return (
    <p className="flex items-center gap-1 text-meta leading-snug text-[#6C757D]">
      <Info className="h-3.5 w-3.5 shrink-0" aria-hidden />
      {sourceUnitNotice(crop, subject)}
    </p>
  );
}

/** 원문 Markdown (CommonMark + GFM 표). raw HTML은 렌더링하지 않는다 */
export function MarkdownView({ source }: { source: string }) {
  return (
    <div className="prediction-md text-body leading-[1.7] text-[#343A40]">
      <ReactMarkdown
        remarkPlugins={[[remarkGfm, { singleTilde: false }]]}
        skipHtml
        components={{
          h1: (p) => <h3 className="mt-4 text-subtitle font-bold text-foreground" {...p} />,
          h2: (p) => <h3 className="mt-4 text-body-lg font-bold text-foreground" {...p} />,
          h3: (p) => <h4 className="mt-3 text-body font-bold text-foreground" {...p} />,
          h4: (p) => <h5 className="mt-3 text-body font-bold text-foreground" {...p} />,
          p: (p) => <p className="mt-2" {...p} />,
          ul: (p) => <ul className="mt-2 list-disc space-y-1 pl-5" {...p} />,
          ol: (p) => <ol className="mt-2 list-decimal space-y-1 pl-5" {...p} />,
          strong: (p) => <strong className="font-bold text-foreground" {...p} />,
          img: () => null,
          table: (p) => (
            <div className="mt-3 overflow-x-auto rounded-lg border border-[#E9ECEF]" tabIndex={0} role="region" aria-label="표 (가로 스크롤)">
              <table className="min-w-max border-collapse text-meta" {...p} />
            </div>
          ),
          th: (p) => <th className="border-b border-[#E9ECEF] bg-[#F8F9FA] px-2.5 py-1.5 text-left font-bold whitespace-nowrap" {...p} />,
          td: (p) => <td className="border-b border-[#F1F3F5] px-2.5 py-1.5 whitespace-nowrap" {...p} />,
          a: ({ href, children }) => {
            const url = safeExternalUrl(href);
            return url ? (
              <a href={url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#1F7A50] underline">
                {children}
              </a>
            ) : (
              <span>{children}</span>
            );
          },
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}

/** 한 영역 실패가 전체 화면을 지우지 않도록 감싸는 경계 */
export class SectionBoundary extends Component<{ name: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.error(`[prediction] ${this.props.name} 영역 오류`, err);
  }
  render() {
    if (this.state.failed) {
      return (
        <StateNotice
          tone="warn"
          title={`${this.props.name} 정보를 불러오지 못했어요`}
          description="다른 영역은 그대로 볼 수 있어요."
          action={
            <button
              type="button"
              onClick={() => this.setState({ failed: false })}
              className="h-9 rounded-lg border border-[#DEE2E6] bg-white px-3 text-meta font-bold text-[#495057]"
            >
              다시 시도
            </button>
          }
          className="mt-3"
        />
      );
    }
    return this.props.children;
  }
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 flex items-end justify-between gap-2">
      <h2 className="text-title font-bold text-foreground">{children}</h2>
      {right}
    </div>
  );
}
