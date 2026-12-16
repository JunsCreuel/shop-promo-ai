import { useEffect, useState, type ReactNode } from "react";
import { Logo } from "@/components/ui/Logo";
import { cn } from "@/lib/utils/cn";
import { Editor } from "./Editor";
import { Home } from "./Home";
import type { Project } from "./project";
import { References } from "./References";
import { SitePanel } from "./SitePanel";
import type { SitePage } from "./studio";

type Page = "reels" | "refs" | SitePage;
const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const MENU: readonly { id: Page; label: string; icon: ReactNode }[] = [
  { id: "reels", label: "릴스", icon: <><rect x="6" y="3" width="12" height="18" rx="2" /><path d="m10.5 9 4 3-4 3V9Z" /></> },
  { id: "refs", label: "참고 영상", icon: <><path d="M7 3h10v18l-5-4-5 4V3Z" /></> },
  { id: "poster", label: "포스터", icon: <><rect x="5" y="3" width="14" height="18" rx="1" /><path d="M8 7h8M8 10.5h5" /><circle cx="12" cy="16" r="2" /></> },
  { id: "cards", label: "카드뉴스", icon: <><rect x="3" y="6" width="12" height="12" rx="1" /><path d="M18 7.5v9M21 9v6" /></> },
  { id: "blog", label: "블로그", icon: <><path d="M5 4h14v16H5z" /><path d="M8 8h8M8 12h8M8 16h4" /></> },
  { id: "designs", label: "내 디자인", icon: <><path d="M3 7V5h6l2 2h10v12H3V7Z" /></> },
];

export function App() {
  const [page, setPage] = useState<Page>("reels");
  const [open, setOpen] = useState<Project | null>(null);
  const [connected, setConnected] = useState<boolean | null>(null);
  useEffect(() => {
    void window.studio.connected().then(setConnected);
    return window.studio.onAccount(setConnected);
  }, []);

  return (
    <div className="flex h-full bg-canvas text-ink">
      <nav aria-label="만들 것" className="flex w-20 shrink-0 flex-col items-center border-r border-line-soft py-4">
        <Logo className="mb-4 text-sm" />
        {MENU.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-current={page === m.id ? "page" : undefined}
            onClick={() => setPage(m.id)}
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
          {connected ? "로그아웃" : "로그인"}
        </button>
      </nav>
      <main className="min-w-0 flex-1">
        {page === "reels" ? open ? <Editor key={open.id} first={open} connected={connected === true} onClose={() => setOpen(null)} /> : <Home onOpen={setOpen} /> : page === "refs" ? <References /> : <SitePanel page={page} connected={connected} />}
      </main>
    </div>
  );
}
