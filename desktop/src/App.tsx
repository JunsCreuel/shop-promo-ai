import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { CoverRoot, Plain } from "./controls";
import { Designs } from "./Designs";
import { Home } from "./Home";
import { knownShops, newProject, readProject, withNews, type Project } from "./project";
import { References } from "./References";
import { SitePanel } from "./SitePanel";
import type { ProjectRow, SiteDesign } from "./studio";
import { forSave, nextRev } from "./useProject";
import { Workspace, type Door, type Guard } from "./Workspace";

type Page = "home" | "work" | "refs" | "designs";
const TITLE = { refs: "참고 영상", designs: "내 디자인" } as const;

export function App() {
  const [page, setPage] = useState<Page>("home");
  const [open, setOpen] = useState<{ project: Project; door: Door } | null>(null);
  const [rows, setRows] = useState<ProjectRow[] | null>(null);
  const [error, setError] = useState("");
  const [single, setSingle] = useState<SiteDesign | null>(null);
  const [connected, setConnected] = useState<boolean | null>(null);
  /** 연 작업은 저장한 뒤에만 다른 화면으로 옮긴다 */
  const guard = useRef<Guard | null>(null);
  const onGuard = useCallback((g: Guard | null) => void (guard.current = g), []);
  const leave = (go: () => void) => (guard.current ? guard.current(go) : go());

  useEffect(() => {
    void window.studio.connected().then(setConnected);
    return window.studio.onAccount(setConnected);
  }, []);
  const list = useCallback(() => window.studio.list().then((all) => (setRows(all), all)), []);

  // 처음 화면: 검토 링크에 온 답을 작업마다 적는다. 작업을 열어 둔 동안은 그 작업이 스스로 받는다
  const linked = (page === "home" && connected && rows?.filter((r) => r.linked).map((r) => r.id).join()) || "";
  useEffect(() => {
    if (!linked) return;
    const take = async () => {
      const news = await window.studio.reviewNews(linked.split(",")).catch(() => null);
      let wrote = false;
      for (const id of new Set(news?.map((x) => x.work))) {
        const now = readProject(await window.studio.open(id));
        const next = withNews(now, news ?? []);
        if (next === now || guard.current) continue;
        await window.studio.save(forSave(next), nextRev());
        wrote = true;
      }
      if (wrote) await list();
    };
    const run = () => void take().catch((e) => console.warn("[review]", e));
    run();
    window.addEventListener("focus", run);
    return () => window.removeEventListener("focus", run);
  }, [linked, list]);

  const enter = (project: Project, door: Door = {}) => {
    setError("");
    setOpen({ project, door });
    setPage("work");
  };
  const openId = (id: string, door: Door = {}) => void window.studio.open(id).then((p) => enter(p, door), () => setError("작업 파일을 열지 못했어요."));
  /** 빈 새 작업. 무엇을 넣기 전에는 파일로 남기지 않는다 */
  const create = (shop = "") => {
    const p = newProject();
    const known = knownShops(rows ?? []).find((s) => s.name === shop);
    enter(known ? { ...p, brief: { ...p.brief, shop: known.name, ...known.about } } : p);
  };
  const bring = () => void window.studio.bring().then((id) => id && openId(id), () => setError("PROMO 스튜디오에서 저장한 사본 폴더가 아니에요."));
  // 처음 켰을 때 저장한 작업이 없으면 자료를 넣는 화면부터
  useEffect(() => {
    void list().then((all) => {
      if (all.length) return;
      setOpen({ project: newProject(), door: {} });
      setPage("work");
    });
  }, [list]);
  const home = () => {
    void list().then((all) => {
      if (!all.length) return create();
      setOpen(null);
      setPage("home");
    });
  };
  const side = page === "refs" || page === "designs";
  const back = (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b border-line-soft bg-surface px-4">
      <button type="button" aria-label="처음 화면" onClick={() => leave(home)} className="press mr-2 rounded-btn py-2 text-base">
        <Logo />
      </button>
      <h1 className="text-lg font-bold">{single ? single.title || "디자인" : side && TITLE[page]}</h1>
      {single ? (
        <Plain onClick={() => setSingle(null)}>내 디자인으로</Plain>
      ) : (
        open && (
          <Plain onClick={() => setPage("work")}>
            <Icon name="chevronLeft" className="h-4 w-4" />
            작업으로 돌아가기
          </Plain>
        )
      )}
    </header>
  );

  return (
    <main className="@container h-full bg-canvas text-ink">
      {/* 참고 영상에 다녀와도 보던 자리와 실행 취소가 남게 열어 둔다 */}
      {open && <Workspace key={open.project.id} first={open.project} door={open.door} active={page === "work"} connected={connected} onGuard={onGuard} onHome={home} onRefs={() => leave(() => setPage("refs"))} onBring={rows?.length ? undefined : bring} />}
      {page === "home" && rows && (
        <Home
          rows={rows}
          connected={connected}
          error={error}
          onOpen={openId}
          onNew={create}
          onCopy={(id) => void window.studio.copy(id).then((next) => openId(next), () => setError("작업을 복사하지 못했어요."))}
          onTrash={(id) => void window.studio.trash(id).then(home, () => setError("작업을 지우지 못했어요."))}
          onBring={bring}
          onPage={setPage}
        />
      )}
      {page === "refs" && <References bar={back} />}
      {page === "designs" && (
        <CoverRoot>
          <div className="flex h-full flex-col">
            {back}
            <div className="min-h-0 flex-1">
              {single ? (
                <SitePanel want={{ key: `design-${single.id}`, page: single.mode === "cards" || single.mode === "blog" ? single.mode : "poster", design: single.id }} connected={connected} onNow={() => undefined} />
              ) : (
                <Designs
                  rows={rows ?? []}
                  connected={connected}
                  onOpen={openId}
                  onSite={setSingle}
                />
              )}
            </div>
          </div>
        </CoverRoot>
      )}
    </main>
  );
}
