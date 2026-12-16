import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Logo } from "@/components/ui/Logo";
import { cn } from "@/lib/utils/cn";
import { Home } from "./Home";
import type { Project } from "./project";
import { References } from "./References";
import { SitePanel } from "./SitePanel";
import type { SitePage, SiteWant } from "./studio";
import { Workspace, type Guard } from "./Workspace";

type Page = "work" | "refs" | SitePage;
const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const MENU: readonly { id: Page; label: string; icon: ReactNode }[] = [
  { id: "work", label: "작업", icon: <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M4 9h16M9 9v11" /></> },
  { id: "refs", label: "참고 영상", icon: <><path d="M7 3h10v18l-5-4-5 4V3Z" /></> },
  { id: "poster", label: "포스터", icon: <><rect x="5" y="3" width="14" height="18" rx="1" /><path d="M8 7h8M8 10.5h5" /><circle cx="12" cy="16" r="2" /></> },
  { id: "cards", label: "카드뉴스", icon: <><rect x="3" y="6" width="12" height="12" rx="1" /><path d="M18 7.5v9M21 9v6" /></> },
  { id: "blog", label: "블로그", icon: <><path d="M5 4h14v16H5z" /><path d="M8 8h8M8 12h8M8 16h4" /></> },
  { id: "designs", label: "내 디자인", icon: <><path d="M3 7V5h6l2 2h10v12H3V7Z" /></> },
];

export function App() {
  const [page, setPage] = useState<Page>("work");
  const [open, setOpen] = useState<Project | null>(null);
  const [name, setName] = useState("");
  const [stuck, setStuck] = useState(false);
  /** 연 작업을 저장한 뒤에만 다른 메뉴로 옮긴다 */
  const guard = useRef<Guard | null>(null);
  const onGuard = useCallback((g: Guard | null) => void (guard.current = g), []);
  const leave = (go: () => void) => (page === "work" && guard.current ? guard.current(go) : go());
  const [wants, setWants] = useState<Partial<Record<SitePage, SiteWant>>>({});
  const [connected, setConnected] = useState<boolean | null>(null);
  useEffect(() => {
    void window.studio.connected().then(setConnected);
    return window.studio.onAccount(setConnected);
  }, []);
  const goSite = (want: SiteWant) =>
    leave(() => {
      setWants((all) => ({ ...all, [want.page]: want }));
      setPage(want.page);
    });
  const plain = (p: SitePage): SiteWant => ({ key: p, page: p });
  const site = page === "work" || page === "refs" ? null : (wants[page] ?? plain(page));

  return (
    <div className="flex h-full bg-canvas text-ink">
      <nav aria-label="메뉴" className="flex w-20 shrink-0 flex-col items-center border-r border-line-soft py-4">
        <Logo className="mb-4 text-sm" />
        {MENU.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-current={page === m.id ? "page" : undefined}
            onClick={() => (m.id === page ? undefined : leave(() => setPage(m.id)))}
            className={cn("press flex w-16 flex-col items-center gap-1 rounded-btn py-2.5 text-xs font-semibold", page === m.id ? "bg-brand-50 text-brand-700" : "text-muted hover:bg-subtle hover:text-ink")}
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden {...stroke}>
              {m.icon}
            </svg>
            {m.label}
          </button>
        ))}
        <button
          type="button"
          disabled={connected === null}
          onClick={() => void (connected ? window.studio.logout() : window.studio.login())}
          className="press mt-auto w-16 rounded-btn py-2.5 text-xs font-semibold text-muted hover:bg-subtle hover:text-ink"
        >
          {connected === null ? "확인 중" : connected ? "로그아웃" : "로그인"}
        </button>
      </nav>
      <main className="@container min-w-0 flex-1">
        {/* 다른 메뉴에 다녀와도 고치던 자리와 실행 취소가 남게 열어 둔다 */}
        {open && <Workspace key={open.id} first={open} active={page === "work"} connected={connected} onName={setName} onStuck={setStuck} onGuard={onGuard} onSite={goSite} onRefs={() => leave(() => setPage("refs"))} onClose={() => setOpen(null)} />}
        {page === "work" && !open && <Home onOpen={setOpen} />}
        {page === "refs" && <References />}
        {site && !stuck && (
          <SitePanel
            want={site}
            connected={connected}
            work={site.work === open?.id ? name : ""}
            onReady={() => site.first && setWants((all) => ({ ...all, [site.page]: { ...site, first: undefined } }))}
            onBack={() => setPage("work")}
            onFree={() => setWants((all) => ({ ...all, [site.page]: plain(site.page) }))}
          />
        )}
      </main>
    </div>
  );
}
