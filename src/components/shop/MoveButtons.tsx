"use client";

import { Icon } from "@/components/ui/Icon";

/** 목록 항목 오른쪽 위의 "위로·아래로·지우기" 버튼 */
export function MoveButtons({
  label,
  onUp,
  onDown,
  onDelete,
}: {
  /** 화면 읽기 프로그램용 이름. 예: "수분 진정 관리" */
  label: string;
  onUp?: () => void;
  onDown?: () => void;
  onDelete?: () => void;
}) {
  const base = "flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-subtle hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent";
  return (
    <div className="-mr-2 -mt-2 flex items-center">
      <button type="button" className={base} onClick={onUp} disabled={!onUp} aria-label={`${label} 위로`}>
        <Icon name="chevronLeft" className="h-5 w-5 rotate-90" />
      </button>
      <button type="button" className={base} onClick={onDown} disabled={!onDown} aria-label={`${label} 아래로`}>
        <Icon name="chevronRight" className="h-5 w-5 rotate-90" />
      </button>
      {onDelete && (
        <button type="button" className={`${base} hover:text-red-600`} onClick={onDelete} aria-label={`${label} 지우기`}>
          <Icon name="trash" className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}
