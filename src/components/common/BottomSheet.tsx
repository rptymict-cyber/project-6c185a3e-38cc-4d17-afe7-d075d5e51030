/**
 * 앱 공통 바텀시트 (기준 모양: AI 시세 예측 "비교 날짜 선택" 시트).
 *
 * - 제목: 패널 기준 정확한 중앙, 18px/700 (text-subtitle). 좌우 44px 동일 공간 확보 → ×가 있어도 치우치지 않음.
 * - ×: 우측 상단, 아이콘 20px, 터치 44×44, 접근성 이름 "닫기".
 * - 보조 안내(description): 제목 아래 본문 시작, 좌측 정렬, 14px/20px, 좌우 20px.
 * - 본문만 스크롤, 헤더·푸터 고정. 상단 모서리 20px, 최대 높이 90dvh, 폭 최대 430px.
 * - 푸터: 좌우 20px · 상단 12px · 하단 16px+safe-area. 주요 버튼은 하나(선택·설정 시트는 "적용").
 * - 열릴 때 첫 포커스는 제목(tabIndex=-1)에 프로그램 방식으로 둔다 → ×가 자동 강조되지 않고, 입력 자동포커스·키보드도 띄우지 않는다.
 *   Tab 이동 시 focus-visible 표시·focus trap·Escape·닫힌 뒤 트리거 포커스 복귀는 Radix 기본 동작 유지.
 *
 * 라이브러리가 다른 시트(vaul Drawer)는 아래 클래스 상수만 재사용한다.
 */
import { useRef, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

export const SHEET_PANEL_CLASS =
  "mx-auto flex max-h-[90dvh] w-full max-w-[430px] flex-col gap-0 overflow-hidden rounded-t-[20px] border-0 bg-white p-0";
export const SHEET_HEADER_CLASS = "grid shrink-0 grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-1 px-2 pb-1 pt-3";
export const SHEET_TITLE_CLASS = "line-clamp-2 break-keep text-center text-subtitle font-bold leading-[26px] text-foreground focus:outline-none";
export const SHEET_CLOSE_CLASS =
  "grid h-11 w-11 place-items-center rounded-full text-[#495057] active:bg-[#F1F3F5] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary";
export const SHEET_DESC_CLASS = "px-5 pb-1 pt-1 text-left text-[14px] leading-5 text-[#495057]";
export const SHEET_FOOTER_CLASS = "shrink-0 border-t border-[#F1F3F5] bg-white px-5 pt-3 pb-[calc(16px+env(safe-area-inset-bottom))]";
export const SHEET_PRIMARY_BUTTON_CLASS =
  "flex h-[52px] w-full items-center justify-center rounded-[14px] bg-primary text-[16px] font-bold leading-6 text-primary-foreground transition-colors active:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-[#DEE2E6] disabled:text-[#6C757D]";
export const SHEET_SECONDARY_BUTTON_CLASS =
  "flex h-[52px] w-full items-center justify-center rounded-[14px] bg-[#F1F3F5] text-[16px] font-bold leading-6 text-foreground transition-colors active:bg-[#E9ECEF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/** 열릴 때 기본 첫 포커스(× 또는 입력)를 막고 제목에 포커스를 둔다 */
export function focusSheetTitle(e: Event, title: HTMLElement | null) {
  e.preventDefault();
  title?.focus({ preventScroll: true });
}

export function SheetCloseIconButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" aria-label="닫기" onClick={onClick} className={SHEET_CLOSE_CLASS}>
      <X className="h-5 w-5" aria-hidden />
    </button>
  );
}

export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  footer,
  children,
  bodyClassName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** 제목 아래 본문 시작의 보조 안내. 없으면 렌더하지 않는다 */
  description?: ReactNode;
  /** 하단 고정 영역(주요 버튼 하나). 즉시 선택형·열람형은 생략 */
  footer?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className={cn(SHEET_PANEL_CLASS, "[&>button:first-of-type]:hidden")}
        onOpenAutoFocus={(e) => focusSheetTitle(e, titleRef.current)}
        {...(description ? {} : { "aria-describedby": undefined })}
      >
        <div className={SHEET_HEADER_CLASS}>
          <span aria-hidden className="h-11 w-11" />
          <SheetTitle ref={titleRef} tabIndex={-1} className={SHEET_TITLE_CLASS}>
            {title}
          </SheetTitle>
          <SheetCloseIconButton onClick={() => onOpenChange(false)} />
        </div>
        {description ? <SheetDescription className={cn(SHEET_DESC_CLASS, "shrink-0")}>{description}</SheetDescription> : null}
        <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain", !footer && "pb-[calc(16px+env(safe-area-inset-bottom))]", bodyClassName)}>
          {children}
        </div>
        {footer ? <div className={SHEET_FOOTER_CLASS}>{footer}</div> : null}
      </SheetContent>
    </Sheet>
  );
}

/** 선택·설정 시트의 하단 주요 버튼 (라벨 기본 "적용") */
export function SheetApplyButton({ onClick, disabled, children = "적용" }: { onClick: () => void; disabled?: boolean; children?: ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={SHEET_PRIMARY_BUTTON_CLASS}>
      {children}
    </button>
  );
}

/** 열람형 시트에 기존 하단 닫기 버튼이 필요할 때만 쓰는 같은 크기의 "닫기" */
export function SheetCloseButton({ onClick, children = "닫기" }: { onClick: () => void; children?: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={SHEET_SECONDARY_BUTTON_CLASS}>
      {children}
    </button>
  );
}

/**
 * 공통 선택 행: 좌우 20px, 16px/24px, 선택 시 배경 + 체크(단일) / 체크박스(복수), 선택 불가는 흐리게 + 사유 배지.
 * 선택 상태는 색 외에 체크 표시와 aria-selected/aria-checked로도 알린다.
 */
export function SheetOptionRow({
  selected,
  onClick,
  title,
  subtitle,
  leading,
  badge,
  disabled = false,
  multi = false,
}: {
  selected: boolean;
  onClick: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  leading?: ReactNode;
  badge?: ReactNode;
  disabled?: boolean;
  multi?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      {...(multi ? { role: "checkbox", "aria-checked": selected } : { role: "option", "aria-selected": selected })}
      aria-disabled={disabled || undefined}
      className={cn(
        "flex min-h-14 w-full items-center gap-3 px-5 py-3 text-left text-[16px] leading-6 transition-colors active:bg-[#F8F9FA] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary",
        selected && "bg-primary-tint",
        disabled && "cursor-not-allowed",
      )}
    >
      {multi ? (
        <span
          aria-hidden
          className={cn(
            "grid h-5 w-5 shrink-0 place-items-center rounded-md border",
            selected ? "border-primary bg-primary text-white" : disabled ? "border-[#DEE2E6] bg-[#F8F9FA]" : "border-[#ADB5BD] bg-white",
          )}
        >
          {selected ? <Check className="h-3.5 w-3.5" /> : null}
        </span>
      ) : null}
      {leading}
      <span className="min-w-0 flex-1">
        <span className={cn("block", selected ? "font-bold text-[#1F5C1F]" : disabled ? "font-semibold text-[#ADB5BD]" : "font-semibold text-foreground")}>{title}</span>
        {subtitle ? <span className={cn("block text-[14px] leading-5", disabled ? "text-[#ADB5BD]" : "text-[#6C757D]")}>{subtitle}</span> : null}
      </span>
      {badge}
      {!multi ? <Check aria-hidden className={cn("h-5 w-5 shrink-0 text-primary", selected ? "visible" : "invisible")} /> : null}
    </button>
  );
}

/** 선택 불가 사유 배지 (예: 예측 미지원) */
export function SheetOptionBadge({ children }: { children: ReactNode }) {
  return <span className="shrink-0 rounded-full bg-[#F1F3F5] px-2 py-0.5 text-[14px] font-bold leading-5 text-[#495057]">{children}</span>;
}
