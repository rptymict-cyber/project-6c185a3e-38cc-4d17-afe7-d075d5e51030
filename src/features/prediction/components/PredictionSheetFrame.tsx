import type { ReactNode } from "react";
import { BottomSheet, SheetApplyButton, SheetCloseButton } from "@/components/common/BottomSheet";

/** AI 시세 예측 바텀시트: 앱 공통 BottomSheet를 그대로 쓴다 (본문만 스크롤, 하단 버튼 고정) */
export function PredictionSheetFrame({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title={title} description={description} footer={footer}>
      {children}
    </BottomSheet>
  );
}

/** 선택·설정 시트의 주요 버튼 (공통 "적용" 버튼) */
export const SheetPrimaryButton = SheetApplyButton;
export { SheetCloseButton };
