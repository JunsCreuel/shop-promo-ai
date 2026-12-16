import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/utils/cn";
import { Mark } from "./icons";
import type { Saved } from "./useProject";

/** 한 화면에 하나뿐인 주 동작. 브랜드 주황 바탕에 진한 글자 (대비 5.4:1) */
export function Go({ className, children, busy, quiet, ...rest }: ComponentProps<"button"> & { busy?: boolean; /** 열린 도구에 주 동작이 따로 있을 때는 테두리만 */ quiet?: boolean }) {
  return (
    <button type="button" aria-busy={busy || undefined} {...rest} disabled={rest.disabled || busy} className={cn("press inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-btn px-5 text-base font-bold whitespace-nowrap text-ink disabled:text-muted", quiet ? "border border-line hover:bg-subtle" : "bg-brand-500 hover:bg-brand-400 disabled:bg-line-soft", className)}>
      {busy && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
}
/** 글자만 있는 보조 동작 */
export const Plain = ({ className, on, ...rest }: ComponentProps<"button"> & { /** 열려 있음 */ on?: boolean }) => (
  <button type="button" {...rest} className={cn("press inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-btn px-3 text-sm font-semibold whitespace-nowrap disabled:text-faint disabled:hover:bg-transparent", on ? "bg-ink text-white" : "text-ink hover:bg-ink/5", className)} />
);
/** 아이콘만 있는 버튼 */
export const IconButton = ({ label, className, ...rest }: ComponentProps<"button"> & { label: string }) => (
  <button type="button" aria-label={label} title={label} {...rest} className={cn("press grid h-10 w-10 shrink-0 place-items-center rounded-btn text-ink hover:bg-ink/5 disabled:text-line disabled:hover:bg-transparent", className)} />
);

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
        <span className="flex h-10 items-center px-1 text-muted">{saved === "saved" ? "저장됨" : "저장 중"}</span>
      )}
    </span>
  );
}

/** 위에 무엇이 떠 있는 동안에는 사이트 화면을 치운다 (본체가 얹는 화면이라 늘 맨 위에 있다) */
const Cover = createContext<(by: number) => void>(() => undefined);
export const Covered = createContext(false);
export function CoverRoot({ children }: { children: ReactNode }) {
  const [count, setCount] = useState(0);
  const add = useCallback((by: number) => setCount((n) => n + by), []);
  return (
    <Cover.Provider value={add}>
      <Covered.Provider value={count > 0}>{children}</Covered.Provider>
    </Cover.Provider>
  );
}
export function useCover(open: boolean) {
  const cover = useContext(Cover);
  useEffect(() => {
    if (!open) return;
    cover(1);
    return () => cover(-1);
  }, [open, cover]);
}

type PopProps = { label: string; trigger: ReactNode; className?: string; panel?: string; right?: boolean; /** 위로 열기 */ up?: boolean; children: (close: () => void) => ReactNode };
/** 누른 자리 바로 아래에 열리는 작은 창. 닫으면 열었던 버튼으로 돌아간다 */
export function Pop({ label, trigger, className, panel, right, up, children }: PopProps) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  useCover(open);
  // 닫을 때만 열었던 버튼으로 돌아간다. 딴 곳을 눌러 닫으면 누른 곳에 둔다
  const back = useRef(false);
  const close = useCallback(() => setOpen(false), []);
  useEffect(() => {
    if (!open && back.current) button.current?.focus();
    back.current = open;
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const first = box.current?.querySelector<HTMLElement>("[data-first], [data-pop] input, [data-pop] button:not(:disabled)");
    first?.focus();
    const away = (e: PointerEvent) => {
      if (box.current?.contains(e.target as Node)) return;
      back.current = false;
      setOpen(false);
    };
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [open]);
  return (
    <div
      ref={box}
      className="relative min-w-0"
      onKeyDown={(e) => {
        if (!open || e.key !== "Escape" || e.nativeEvent.isComposing) return;
        e.stopPropagation();
        close();
      }}
    >
      <button ref={button} type="button" aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined} aria-label={label} title={label} onClick={() => setOpen((v) => !v)} className={cn("press rounded-btn hover:bg-ink/5", open && "bg-ink/5", className)}>
        {trigger}
      </button>
      {open && (
        <div id={id} data-pop role="dialog" aria-label={label} className={cn("absolute z-50 max-h-[calc(100vh-96px)] overflow-y-auto rounded-card bg-surface p-4 shadow-float", up ? "bottom-full mb-1" : "top-full mt-1", right ? "right-0" : "left-0", panel ?? "w-80")}>
          {children(close)}
        </div>
      )}
    </div>
  );
}

export type MoreItem = { label: string; onClick: () => void; disabled?: boolean; why?: string };
/** 자주 쓰지 않는 동작 */
export const More = ({ items, label = "더보기", up, trigger }: { items: readonly MoreItem[]; label?: string; up?: boolean; trigger?: ReactNode }) => (
  <Pop label={label} right up={up} trigger={trigger ?? <Mark name="more" />} className={cn("grid h-10 place-items-center", !trigger && "w-10")} panel="w-max min-w-52 p-1!">
    {(close) => (
      <ul>
        {items.map((m) => (
          <li key={m.label}>
            <button
              type="button"
              disabled={m.disabled}
              onClick={() => {
                close();
                m.onClick();
              }}
              className="block w-full rounded-btn px-3 py-2.5 text-left text-base whitespace-nowrap hover:bg-subtle disabled:text-muted"
            >
              {m.label}
              {m.disabled && m.why && <span className="block text-sm">{m.why}</span>}
            </button>
          </li>
        ))}
      </ul>
    )}
  </Pop>
);

/** 고른 것 옆에 열리는 도구. 결과물 자리는 움직이지 않는다 */
export function Panel({ title, sub, onClose, children, foot }: { title: string; /** 무엇에 쓰는 도구인지 */ sub?: string; onClose: () => void; children: ReactNode; foot?: ReactNode }) {
  return (
    <aside
      data-tool
      aria-label={[sub, title].filter(Boolean).join(" ")}
      className="absolute top-3 right-3 bottom-3 z-20 flex w-[340px] flex-col rounded-card bg-surface shadow-float"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || e.nativeEvent.isComposing) return;
        e.stopPropagation();
        onClose();
      }}
    >
      <header className="flex shrink-0 items-center gap-2 pt-2 pr-2 pl-5">
        <h2 className="min-w-0 flex-1 truncate text-base font-bold">
          {sub && <span className="mr-2 font-normal text-muted">{sub}</span>}
          {title}
        </h2>
        <IconButton label={`${title} 닫기`} onClick={onClose}>
          <Icon name="x" />
        </IconButton>
      </header>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pt-2 pb-5">{children}</div>
      {foot && <div className="shrink-0 border-t border-line-soft p-4">{foot}</div>}
    </aside>
  );
}
