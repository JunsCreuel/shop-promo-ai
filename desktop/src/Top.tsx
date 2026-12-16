import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { cn } from "@/lib/utils/cn";
import { IconButton, Pop } from "./controls";
import { Mark } from "./icons";

export const TABS = { home: "홈", works: "내 작업", library: "자료실", refs: "참고 영상" } as const;
export type Tab = keyof typeof TABS;

type TopProps = { now: Tab; connected: boolean | null; onTab: (t: Tab) => void; onFind: () => void; onBring: () => void; /** 열어 둔 작업으로 돌아가기 */ children?: ReactNode };
/** 작업을 열기 전 화면들의 위 한 줄 */
export function Top({ now, connected, onTab, onFind, onBring, children }: TopProps) {
  const item = (label: string, onClick: () => void) => (
    <li>
      <button type="button" onClick={onClick} className="block w-full rounded-btn px-3 py-2.5 text-left text-base whitespace-nowrap hover:bg-subtle">
        {label}
      </button>
    </li>
  );
  return (
    <header className="relative z-40 flex h-16 shrink-0 items-stretch border-b border-line bg-surface pr-9 pl-12">
      <button type="button" aria-label="처음 화면" onClick={() => onTab("home")} className="press flex items-center gap-1.5 self-center rounded-btn py-1">
        <Logo className="text-xl" />
        <span className="text-lg">Studio</span>
      </button>
      <nav aria-label="주 메뉴" className="ml-12 flex gap-4">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <button key={t} type="button" aria-current={t === now ? "page" : undefined} onClick={() => onTab(t)} className={cn("relative px-3.5 text-lg after:absolute after:inset-x-0 after:-bottom-px after:h-1", t === now ? "font-bold after:bg-brand-500" : "hover:after:bg-line")}>
            {TABS[t]}
          </button>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-2">
        {children}
        <IconButton label="작업 찾기" onClick={onFind} className="h-11 w-11">
          <Mark name="search" className="h-6 w-6" />
        </IconButton>
        <span aria-hidden className="mx-2 h-7 w-px bg-line" />
        <Pop
          label="계정"
          right
          className="flex h-11 items-center gap-2 px-2"
          panel="w-max min-w-52 p-1!"
          trigger={
            <>
              {connected === false ? <span className="px-1 text-base font-semibold">로그인 전</span> : <Icon name="users" />}
              <Mark name="chevron" className="h-4 w-4" />
            </>
          }
        >
          {(close) => {
            const then = (go: () => unknown) => () => {
              close();
              void go();
            };
            return (
              <ul>
                {connected !== null && item(connected ? "로그아웃" : "로그인", then(() => (connected ? window.studio.logout() : window.studio.login())))}
                {item("저장한 사본 열기", then(onBring))}
              </ul>
            );
          }}
        </Pop>
      </div>
    </header>
  );
}

/** 한 메뉴 안의 갈래 */
export function Split<K extends string>({ label, options, now, onPick }: { label: string; options: Record<K, string>; now: K; onPick: (k: K) => void }) {
  return (
    <div role="group" aria-label={label} className="flex gap-6">
      {(Object.keys(options) as K[]).map((k) => (
        <button key={k} type="button" aria-pressed={k === now} onClick={() => onPick(k)} className={cn("press h-11 text-xl", k === now ? "font-bold" : "text-muted hover:text-ink")}>
          {options[k]}
        </button>
      ))}
    </div>
  );
}
