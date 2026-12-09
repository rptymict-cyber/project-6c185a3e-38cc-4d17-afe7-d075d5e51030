import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Check, Plus, Search, Star, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { DetailHeader } from "@/components/detail-header";
import { AppHeader } from "@/components/app-header";
import { cn } from "@/lib/utils";
import { CropIcon } from "@/components/crop-icon";
import { SwipeReorderList, type SRItem } from "@/components/swipe-reorder-list";
import { useFavoritePriceStore } from "@/features/favorites/favoriteStore";
import type { FavoritePriceItem } from "@/features/favorites/types";
import { useMarketFilter } from "@/store/market";
import { NO_FAVORITE_QUOTE, resolveFavoriteQuote } from "@/features/favorites/favoriteQuote";
import { repository, useTildaData } from "@/features/prediction/data/source";
import { formatPrice } from "@/features/prediction/data/calc";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/watchlist/")({
  component: WatchlistPage,
  head: () => ({
    meta: [
      { title: "즐겨찾기 — AGDICT" },
      {
        name: "description",
        content: "저장한 시세 조회 조건을 빠르게 다시 확인하세요.",
      },
    ],
  }),
});

function sortFavorites(items: FavoritePriceItem[]): FavoritePriceItem[] {
  return items.slice().sort((a, b) => {
    const ao = a.order;
    const bo = b.order;
    if (ao != null && bo != null) return ao - bo;
    if (ao != null) return -1;
    if (bo != null) return 1;
    return a.createdAt > b.createdAt ? -1 : 1;
  });
}

function WatchlistPage() {
  const items = useFavoritePriceStore((s) => s.items);
  const removeFavorite = useFavoritePriceStore((s) => s.removeFavorite);
  const setOrder = useFavoritePriceStore((s) => s.setOrder);
  const [query, setQuery] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);

  const sorted = useMemo(() => sortFavorites(items), [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter((it) =>
      [it.cropName, it.varietyName, it.marketName, it.corporationName, it.originName, it.unit]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [sorted, query]);

  const isSearching = query.trim().length > 0;

  // 목록이 비면 편집 모드 자동 종료
  useEffect(() => {
    if (items.length === 0 && editMode) {
      setEditMode(false);
      setSelectedIds(new Set());
    }
  }, [items.length, editMode]);

  const exitEditMode = () => {
    setEditMode(false);
    setSelectedIds(new Set());
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const visibleIds = filtered.map((it) => it.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));

  const toggleSelectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        visibleIds.forEach((id) => next.delete(id));
      } else {
        visibleIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const [isDeleting, setIsDeleting] = useState(false);

  const performDelete = async () => {
    if (isDeleting || selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);
    setIsDeleting(true);
    try {
      // 기존 단건 삭제 API를 안전하게 순차 호출 (removeFavorite은 로컬 스토어)
      ids.forEach((id) => removeFavorite(id));
      setConfirmOpen(false);
      setSelectedIds(new Set());
      setEditMode(false);
      toast("즐겨찾기에서 삭제되었습니다.");
    } catch {
      toast("삭제하지 못했습니다. 다시 시도해주세요.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleReorder = (ids: string[]) => {
    if (isSearching) return;
    setOrder(ids);
  };

  const rows: SRItem[] = filtered.map((it) => ({
    id: it.id,
    render: () => <FavoriteCardBody item={it} />,
  }));

  const editHeader = (
    <DetailHeader
      left={
        <button
          type="button"
          onClick={exitEditMode}
          className="min-h-11 min-w-11 px-2 text-body-lg font-medium text-foreground"
        >
          취소
        </button>
      }
      title="즐겨찾기 삭제"
      right={
        <button
          type="button"
          onClick={toggleSelectAllVisible}
          className="min-h-11 px-2 text-body-lg font-bold text-[#E03131]"
        >
          {allVisibleSelected ? "전체 해제" : "전체 선택"}
        </button>
      }
    />
  );

  const normalHeader = (
    <AppHeader
      title="즐겨찾기"
      showRefresh={false}
      showBell={false}
      right={
        items.length > 0 ? (
          <button
            type="button"
            onClick={() => setEditMode(true)}
            className="min-h-[44px] px-3 text-body-lg font-bold text-[#3A8A3A]"
          >
            편집
          </button>
        ) : undefined
      }
    />
  );

  const bottomBar = editMode ? (
    <div
      className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] z-20 border-t border-border bg-background"
    >
      <div className="grid grid-cols-2 items-center gap-3 px-4 py-3">
        <button
          type="button"
          onClick={exitEditMode}
          className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-muted text-body-lg font-bold text-foreground active:opacity-90"
        >
          취소
        </button>
        <button
          type="button"
          disabled={selectedIds.size === 0 || isDeleting}
          onClick={() => setConfirmOpen(true)}
          className={cn(
            "inline-flex min-h-[48px] items-center justify-center rounded-xl px-4 text-body-lg font-bold",
            selectedIds.size === 0 || isDeleting
              ? "cursor-not-allowed bg-muted text-muted-foreground"
              : "bg-[#E03131] text-white active:opacity-90",
          )}
        >
          {isDeleting ? "삭제 중…" : "삭제"}
        </button>
      </div>
    </div>
  ) : undefined;


  return (
    <AppShell screenId="FAV-001_즐겨찾기" screenState={items.length === 0 || filtered.length === 0 ? "Empty" : "Default"} header={editMode ? editHeader : normalHeader} bottom={bottomBar}>
      {items.length > 0 && (
        <div className="px-4 pt-4">
          <h1 className="text-display font-black tracking-tight text-foreground">즐겨찾기</h1>
          <p className="mt-1 text-body text-muted-foreground">
            총 <span className="font-semibold text-foreground">{items.length}</span>
            개의 저장한 시세 조건
          </p>
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          {!editMode && (
            <div className="px-4 pt-3">
              <label className="flex h-11 items-center gap-2 rounded-xl border border-input bg-secondary/50 px-3">
                <Search className="h-4 w-4 text-muted-foreground" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="품목, 품종, 시장명으로 검색하세요"
                  className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted-foreground"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="지우기"
                    className="relative grid h-6 w-6 place-items-center rounded-full text-muted-foreground after:absolute after:-inset-[10px] after:content-['']"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </label>
              {!isSearching && filtered.length > 1 && (
                <p className="mt-2 text-center text-caption text-muted-foreground">
                  <span className="mr-1 tracking-tighter">⋮⋮</span>를 드래그해 순서를 바꿀 수 있어요
                </p>
              )}
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="flex flex-col items-center px-6 pb-16 pt-16 text-center">
              <p className="text-body text-muted-foreground">조건에 맞는 저장된 시세가 없어요</p>
            </div>
          ) : editMode ? (
            <ul className="grid gap-2.5 px-4 pb-32 pt-3">
              {filtered.map((it) => {
                const selected = selectedIds.has(it.id);
                return (
                  <li key={it.id}>
                    <button
                      type="button"
                      onClick={() => toggleSelect(it.id)}
                      aria-pressed={selected}
                      className={cn(
                        "relative block w-full overflow-hidden rounded-2xl border bg-background text-left transition-colors",
                        selected ? "border-[#E03131]" : "border-border",
                      )}
                    >
                      <span className="absolute right-3 top-3 z-10">
                        <SelectCircle checked={selected} />
                      </span>
                      <FavoriteCardBody item={it} disableLink />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <SwipeReorderList
              items={rows}
              onReorder={handleReorder}
              swipeToDelete={false}
              className="w-full bg-background box-border"
              wrapperClassName="w-full box-border rounded-2xl border border-border bg-background overflow-hidden"
              dragHandlePosition="top-right"
            />
          )}
        </>
      )}

      {!editMode && <FabAdd />}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {selectedIds.size === 1
                ? "즐겨찾기를 삭제할까요?"
                : "선택한 즐겨찾기를 삭제할까요?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {selectedIds.size === 1
                ? "선택한 시세 조건이 즐겨찾기에서 삭제됩니다."
                : `선택한 ${selectedIds.size}개의 시세 조건이 즐겨찾기에서 삭제됩니다.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>취소</AlertDialogCancel>
            <AlertDialogAction
              onClick={performDelete}
              disabled={isDeleting}
              className="bg-[#E03131] text-white hover:bg-[#E03131]/90"
            >
              {isDeleting ? "삭제 중…" : "삭제"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}

function SelectCircle({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid h-6 w-6 place-items-center rounded-full border-2 transition-colors",
        checked
          ? "border-[#E03131] bg-[#E03131] text-white"
          : "border-[#CED4DA] bg-background",
      )}
    >
      {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
    </span>
  );
}

function FabAdd() {
  return (
    <Link
      to="/watchlist/add"
      aria-label="즐겨찾기 추가"
      className="fixed bottom-24 right-5 z-40 grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg active:scale-95"
    >
      <Plus className="h-6 w-6" />
    </Link>
  );
}

function FavoriteCardBody({
  item,
  disableLink = false,
}: {
  item: FavoritePriceItem;
  disableLink?: boolean;
}) {
  const navigate = useNavigate();
  const setItem = useMarketFilter((s) => s.setItem);
  const setMarket = useMarketFilter((s) => s.setMarket);
  const setCorp = useMarketFilter((s) => s.setCorp);
  const setUnit = useMarketFilter((s) => s.setUnit);
  // 저장 당시 값이 아니라, 저장 조건으로 지금 조회한 실제 거래 자료만 표시한다
  const { status: dataStatus, version } = useTildaData();
  const { cropId, varietyId, marketId, corporationId, originId, grade, unit } = item;
  const quote = useMemo(() => {
    if (dataStatus !== "ready") return NO_FAVORITE_QUOTE;
    return resolveFavoriteQuote(repository, {
      cropId,
      marketId,
      unit,
      ...(varietyId != null ? { varietyId } : {}),
      ...(corporationId != null ? { corporationId } : {}),
      ...(originId != null ? { originId } : {}),
      ...(grade != null ? { grade } : {}),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cropId, varietyId, marketId, corporationId, originId, grade, unit, dataStatus, version]);
  const pct = quote.changeRate;
  const rising = (pct ?? 0) >= 0;
  const flat = Math.abs(pct ?? 0) < 0.05;

  const unitLabel = item.unit.replace(/\s*기준\s*$/, "");

  const handleOpen = () => {
    if (disableLink) return;
    setItem({
      categoryId: "all",
      categoryLabel: "",
      itemId: item.cropId,
      itemLabel: item.cropName,
      varietyId: item.varietyId ?? item.cropId,
      varietyLabel: item.varietyName ?? item.cropName,
    });
    setMarket(item.marketId, item.marketName);
    setCorp(item.corporationId ?? "all", item.corporationName ?? "전체");
    setUnit(item.unit);
    navigate({ to: "/market" });
  };


  const Inner = (
    <>
      <div className="flex items-start gap-3">
        <div
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-muted"
          aria-hidden
        >
          <CropIcon name={item.cropName} size={36} />
        </div>
        <div className={cn("min-w-0 flex-1", disableLink && "pr-9")}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="truncate text-body-lg font-bold text-foreground">
                {item.cropName}
                {item.varietyName ? ` · ${item.varietyName}` : ""}
              </div>
            </div>
            {!disableLink && (
              <Star
                className="mr-9 h-5 w-5 shrink-0 text-[#F5B301]"
                fill="#F5B301"
                strokeWidth={1.5}
                aria-hidden
              />
            )}
          </div>
          <div className="mt-0.5 truncate text-caption text-muted-foreground">
            {item.marketName} · {item.corporationName ?? "전체 법인"}
          </div>
          <div className="truncate text-caption text-muted-foreground">
            {item.originName ?? "전체 산지"} · {unitLabel} 기준
            {item.grade ? ` · ${item.grade}` : ""}
          </div>
        </div>
      </div>

      <div className="my-3 border-t border-[#F1F3F5]" />

      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-baseline gap-1">
            <span className="font-data text-display font-black leading-none tabular-nums text-foreground">
              {formatPrice(quote.kgPrice)}
            </span>
            <span className="text-caption font-medium text-muted-foreground">원/kg</span>
          </div>
          <div className="mt-1.5 text-meta text-muted-foreground">
            {unitLabel} 기준 {quote.unitPrice != null ? `${formatPrice(quote.unitPrice)}원` : "—"}
            {quote.volumeTon != null ? ` · 거래량 ${quote.volumeTon.toLocaleString("ko-KR")}t` : ""}
          </div>
        </div>
        {pct != null && (
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span
            className={cn(
              "inline-flex items-center whitespace-nowrap text-body-lg font-bold tabular-nums",
              flat ? "text-muted-foreground" : rising ? "text-[#E03131]" : "text-[#1971C2]",
            )}
          >
            {flat ? "— 0.0%" : `${rising ? "▲ +" : "▼ "}${pct.toFixed(1)}%`}
          </span>
          <span className="text-meta text-muted-foreground">직전 거래일 대비</span>
        </div>
        )}
      </div>
    </>
  );

  if (disableLink) {
    return <div className="bg-transparent p-4">{Inner}</div>;
  }

  return (
    <div className="bg-background p-4">
      <button type="button" onClick={handleOpen} className="block w-full text-left">
        {Inner}
      </button>
    </div>
  );
}

function EmptyState() {
  return (
    <div
      className="flex flex-col items-center justify-center px-6 text-center"
      style={{ minHeight: "calc(100dvh - 52px - 64px - env(safe-area-inset-bottom))" }}
    >
      <Star className="mb-5 text-[#B2DFB2]" size={48} strokeWidth={1.5} />
      <h3 className="text-subtitle font-bold text-foreground">저장한 시세 조건이 아직 없어요</h3>
      <p className="mt-2 text-body leading-relaxed text-muted-foreground">
        아래 + 버튼으로 관심 있는 품목과 시장을
        <br />
        추가해 보세요.
      </p>
    </div>
  );
}
