"use client";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils/cn";

/**
 * 구역 아래 저장 줄. 저장 안 한 변경이 있으면 화면 아래(휴대폰 아래 메뉴 바로 위)에 붙어 따라온다.
 * - 고친 것이 있으면: "저장하지 않은 변경이 있어요" + 되돌리기 + 저장하기
 * - 저장했으면: "저장했어요"
 * - 저장에 실패했으면: 이유를 빨갛게
 */
export function SaveBar({
  dirty,
  saving,
  savedAt,
  error,
  onSave,
  onReset,
  saveLabel = "저장하기",
}: {
  dirty: boolean;
  saving: boolean;
  savedAt: number | null;
  error?: string | null;
  onSave: () => void;
  onReset: () => void;
  saveLabel?: string;
}) {
  return (
    <div
      className={cn(
        "mt-6 rounded-2xl border px-4 py-3",
        // 고친 것이 있을 때만 화면 아래에 붙어 따라온다 (휴대폰 화면을 덜 가리게)
        (dirty || saving || error) && "sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-20 shadow-[0_4px_16px_rgba(0,0,0,0.08)] md:bottom-4",
        dirty ? "border-amber-200 bg-amber-50" : "border-line bg-surface",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-1.5 text-sm" aria-live="polite" data-testid="save-status">
          {dirty ? (
            <>
              <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
              <span className="font-semibold text-amber-900">저장하지 않은 변경이 있어요</span>
            </>
          ) : savedAt ? (
            <>
              <Icon name="check" className="h-4 w-4 text-brand-700" />
              <span className="text-brand-800">저장했어요</span>
            </>
          ) : (
            <span className="text-muted">바뀐 내용이 없어요</span>
          )}
        </p>
        <div className="ml-auto flex gap-2">
          {dirty && (
            <Button variant="ghost" size="md" onClick={onReset} disabled={saving}>
              되돌리기
            </Button>
          )}
          <Button size="md" onClick={onSave} loading={saving} disabled={!dirty}>
            {saveLabel}
          </Button>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
