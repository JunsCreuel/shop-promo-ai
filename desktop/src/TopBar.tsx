import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils/cn";
import { Mark } from "./icons";
import type { Saved } from "./useProject";

type TopBarProps = { back: string; onBack: () => void; shop: string; name: string; /** 지금 화면 */ children: ReactNode; right?: ReactNode };

/** 작업 화면 맨 위: 가게 · 홍보 건 · 지금 화면 / 저장 상태와 주 버튼 하나. 좁으면 가운데 이름부터 줄인다 */
export function TopBar({ back, onBack, shop, name, children, right }: TopBarProps) {
  const path = [shop.trim(), name.trim()].filter(Boolean);
  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b border-line-soft pr-4 pl-2 @min-[1200px]:pr-6">
      <Button variant="ghost" size="sm" aria-label={back} title={back} className="shrink-0" onClick={onBack}>
        <Icon name="chevronLeft" />
      </Button>
      <p title={path.join(" > ")} aria-label={path.join(", ")} className="flex min-w-0 shrink items-center gap-2 text-base whitespace-nowrap">
        {shop.trim() && (
          <>
            <span className="max-w-48 min-w-14 shrink truncate text-body">{shop.trim()}</span>
            <Icon name="chevronRight" className="h-4 w-4 text-muted" />
          </>
        )}
        <span className="min-w-14 shrink-[4] truncate font-bold">{name}</span>
        <Icon name="chevronRight" className="h-4 w-4 text-muted" />
      </p>
      {children}
      <div className="ml-auto flex shrink-0 items-center gap-2">{right}</div>
    </header>
  );
}

/** 저장 상태. 못 했으면 눌러서 저장 창을 연다 */
export function SaveMark({ saved, onFix }: { saved: Saved; onFix: () => void }) {
  return (
    <span role="status" className="shrink-0 text-sm whitespace-nowrap">
      {saved === "failed" ? (
        <button type="button" onClick={onFix} className="press flex h-10 items-center gap-1.5 rounded-btn px-2 font-semibold text-danger hover:bg-subtle">
          <Icon name="alert" className="h-4 w-4" />
          저장 실패
        </button>
      ) : (
        <span className="flex h-10 items-center gap-1.5 px-2 text-muted">
          {saved === "saved" && <Icon name="check" className="h-4 w-4" />}
          {saved === "saved" ? "저장됨" : "저장 중"}
        </span>
      )}
    </span>
  );
}

export type MoreItem = { label: string; onClick: () => void; disabled?: boolean; why?: string };
/** 자주 쓰지 않는 동작 */
export function More({ items }: { items: readonly MoreItem[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLButtonElement>("[role=menuitem]:not(:disabled)")?.focus();
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [open]);
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  return (
    <div
      ref={box}
      className="relative"
      onKeyDown={(e) => {
        if (!open) return;
        const all = [...(box.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]:not(:disabled)") ?? [])];
        const by = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
        if (e.key === "Escape") close();
        else if (by) all[(all.indexOf(document.activeElement as HTMLButtonElement) + by + all.length) % all.length]?.focus();
        else return;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <button ref={button} type="button" aria-haspopup="menu" aria-expanded={open} aria-label="더보기" title="더보기" onClick={() => setOpen((v) => !v)} className={cn("press grid h-10 w-10 place-items-center rounded-btn text-body hover:bg-subtle hover:text-ink", open && "bg-subtle")}>
        <Mark name="more" />
      </button>
      {open && (
        <ul role="menu" aria-label="더보기" className="absolute top-full right-0 z-50 mt-1 min-w-52 rounded-btn border border-line-soft bg-surface py-1 shadow-float">
          {items.map((m) => (
            <li key={m.label} role="none">
              <button
                type="button"
                role="menuitem"
                disabled={m.disabled}
                onClick={() => {
                  close();
                  m.onClick();
                }}
                className="block w-full px-4 py-2.5 text-left text-base whitespace-nowrap hover:bg-subtle disabled:text-muted"
              >
                {m.label}
                {m.disabled && m.why && <span className="block text-sm">{m.why}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** 아이콘만 있는 버튼 */
export const IconButton = ({ label, disabled, onClick, children, pressed }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode; pressed?: boolean }) => (
  <button type="button" aria-label={label} title={label} aria-pressed={pressed} disabled={disabled} onClick={onClick} className="press grid h-10 w-10 shrink-0 place-items-center rounded-btn text-ink hover:bg-subtle disabled:text-line disabled:hover:bg-transparent">
    {children}
  </button>
);
