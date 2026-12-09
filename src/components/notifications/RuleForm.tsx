import { useMemo, useState } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { DetailHeader } from "@/components/detail-header";
import { Switch } from "@/components/ui/switch";
import { repository, useTildaData } from "@/features/prediction/data/source";
import { alertRuleUnitPrice, formatWonInt } from "@/components/notifications/ruleQuote";
import { useAlerts, type PriceAlertRule } from "@/store/alerts";
import { cn } from "@/lib/utils";
import { useBackTo } from "@/hooks/useBackTo";

/**
 * 알림 규칙 생성/수정 통합 화면.
 * 기존 price.$variety.alert.tsx + AlertSettingsSheet.tsx 대체.
 */

export type RuleFormSeed = Omit<PriceAlertRule, "id" | "order" | "createdAt">;

export function RuleForm({
  ruleId,
  seed,
}: {
  ruleId?: string;
  seed: RuleFormSeed;
}) {
  const router = useRouter();
  const goBack = useBackTo("/notifications/settings");
  const navigate = useNavigate();
  const upsert = useAlerts((s) => s.upsert);
  const remove = useAlerts((s) => s.remove);

  const isEdit = Boolean(ruleId);

  // ── 개별 상태로 바인딩 (등락률은 상승/하락 별도 상태 — 필수) ──
  const [targetAbove, setTargetAbove] = useState<string>(
    seed.targetAbove != null ? String(seed.targetAbove) : "",
  );
  const [targetBelow, setTargetBelow] = useState<string>(
    seed.targetBelow != null ? String(seed.targetBelow) : "",
  );
  const [swingUp, setSwingUp] = useState<boolean>(seed.swingUp);
  const [swingDown, setSwingDown] = useState<boolean>(seed.swingDown);
  const [swingThreshold] = useState<number>(seed.swingThreshold || 5);
  const [volumeSurge, setVolumeSurge] = useState<boolean>(seed.volumeSurge);
  const [volumeThreshold] = useState<number>(seed.volumeThreshold || 30);
  const [auctionStart, setAuctionStart] = useState<boolean>(seed.auctionStart);

  // 현재가: 규칙 조건 그대로 틸다 실제 거래 자료를 조회한다. 로딩·실패·자료 없음은 null → '—'
  const { status: dataStatus, version } = useTildaData();
  const { itemId, varietyId, marketId, corpId, unit } = seed;
  const currentPrice = useMemo(() => {
    if (dataStatus !== "ready") return null;
    return alertRuleUnitPrice(repository, { itemId, varietyId, marketId, corpId, unit });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId, varietyId, marketId, corpId, unit, dataStatus, version]);

  const handleSave = () => {
    const parsedAbove = targetAbove.trim() ? Number(targetAbove) : null;
    const parsedBelow = targetBelow.trim() ? Number(targetBelow) : null;
    upsert({
      ...(ruleId ? { id: ruleId } : {}),
      ...seed,
      targetAbove: Number.isFinite(parsedAbove ?? NaN) ? parsedAbove : null,
      targetBelow: Number.isFinite(parsedBelow ?? NaN) ? parsedBelow : null,
      swingUp,
      swingDown,
      swingThreshold,
      volumeSurge,
      volumeThreshold,
      auctionStart,
      enabled: seed.enabled ?? true,
    });
    toast.success("알림을 저장했어요");
    navigate({ to: "/notifications/settings" });
  };

  const handleDelete = () => {
    if (!ruleId) return;
    remove(ruleId);
    toast.success("알림을 삭제했어요");
    navigate({ to: "/notifications/settings" });
  };

  const corpLabel =
    seed.corpLabel && seed.corpLabel !== "전체" ? ` · ${seed.corpLabel}` : "";

  return (
    <AppShell
      screenId={isEdit ? "NOTI-004_알림규칙수정" : "NOTI-003_알림규칙추가"}
      header={
        <DetailHeader
          title={isEdit ? "알림 수정" : "알림 추가"}
          onBack={() => goBack()}
        />
      }
    >
      {/* 조건 요약 */}
      <section className="mx-4 mt-4 rounded-[12px] border border-[#E9ECEF] bg-white p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-body-lg font-bold text-foreground">
              {seed.varietyLabel}{" "}
              <span className="text-caption font-medium text-[#868E96]">
                · {seed.itemLabel}
              </span>
            </div>
            <div className="mt-0.5 truncate text-caption text-[#6C757D]">
              {seed.marketLabel}
              {corpLabel} · {seed.unit.replace(" 기준", "")}
            </div>
          </div>
          <div className="shrink-0 text-right">
            <div className="text-meta text-[#868E96]">현재가</div>
            <div className="font-data text-subtitle font-bold text-[#E03131]">
              {formatWonInt(currentPrice)}
            </div>
          </div>
        </div>
      </section>

      <SectionTitle>목표가 알림</SectionTitle>
      <FieldCard>
        <NumField
          label="목표가 이상"
          placeholder="원 이상이면 알림"
          value={targetAbove}
          onChange={setTargetAbove}
        />
        <NumField
          label="목표가 이하"
          placeholder="원 이하이면 알림"
          value={targetBelow}
          onChange={setTargetBelow}
        />
      </FieldCard>

      <SectionTitle>등락률 알림</SectionTitle>
      <FieldCard>
        <ToggleRow
          label={`${swingThreshold}% 이상 상승`}
          value={swingUp}
          onChange={setSwingUp}
        />
        <ToggleRow
          label={`${swingThreshold}% 이상 하락`}
          value={swingDown}
          onChange={setSwingDown}
        />
      </FieldCard>

      <SectionTitle>거래량 알림</SectionTitle>
      <FieldCard>
        <ToggleRow
          label={`전일 대비 ${volumeThreshold}% 이상 증가`}
          value={volumeSurge}
          onChange={setVolumeSurge}
        />
      </FieldCard>

      <SectionTitle>경매 알림</SectionTitle>
      <FieldCard>
        <ToggleRow
          label="경매 시작 알림"
          desc={`${seed.marketLabel} ${seed.varietyLabel} 첫 경매 체결 시 하루 한 번 알림`}
          value={auctionStart}
          onChange={setAuctionStart}
        />
      </FieldCard>

      <div className="h-28" aria-hidden />

      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-30 mx-auto w-full max-w-[430px] border-t border-[#E9ECEF] bg-background px-4 pb-3 pt-3">
        <div className="flex gap-2">
          {isEdit && (
            <button
              onClick={handleDelete}
              className="rounded-[10px] border border-[#E03131] bg-background px-5 py-3 text-body font-bold text-[#E03131] active:bg-[#FFF5F5]"
            >
              삭제
            </button>
          )}
          <button
            onClick={handleSave}
            className="flex-1 rounded-[10px] bg-[#3A8A3A] py-3 text-body font-bold text-white active:bg-[#2F6F2F]"
          >
            {isEdit ? "저장" : "알림 추가"}
          </button>
        </div>
      </div>
    </AppShell>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mx-4 mb-2 mt-5 text-body font-bold text-foreground">
      {children}
    </h2>
  );
}

function FieldCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-4 divide-y divide-[#F1F3F5] overflow-hidden rounded-[12px] border border-[#E9ECEF] bg-white">
      {children}
    </div>
  );
}

function NumField({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex items-center gap-3 px-4 py-3.5">
      <span className="w-[80px] shrink-0 text-body text-[#495057]">{label}</span>
      <input
        inputMode="numeric"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, ""))}
        className="min-w-0 flex-1 bg-transparent text-right text-body tabular-nums outline-none placeholder:text-[#ADB5BD]"
      />
      <span className="shrink-0 text-caption text-[#868E96]">원</span>
    </label>
  );
}

function ToggleRow({
  label,
  desc,
  value,
  onChange,
}: {
  label: string;
  desc?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-3 px-4 py-3.5")}>
      <div className="min-w-0 flex-1">
        <div className="text-body font-medium text-foreground">{label}</div>
        {desc && <div className="mt-0.5 text-caption text-[#868E96]">{desc}</div>}
      </div>
      <Switch
        checked={value}
        onCheckedChange={onChange}
        className="mt-0.5 data-[state=checked]:bg-[#3A8A3A]"
      />
    </div>
  );
}
