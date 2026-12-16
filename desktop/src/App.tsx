import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import type { Reference } from "@/lib/reels/reference";
import { CoverRoot, Plain } from "./controls";
import { Designs } from "./Designs";
import { Home, type LibraryPage } from "./Home";
import { Media, Shops } from "./Library";
import { takeMedia, type Held } from "./Pick";
import { knownShops, newProject, readProject, withNews, type ChannelId, type Project } from "./project";
import { References } from "./References";
import { SitePanel } from "./SitePanel";
import type { ProjectRow, SiteDesign } from "./studio";
import { forSave, nextRev } from "./useProject";
import { Workspace, type Door, type Guard } from "./Workspace";

type Page = "home" | "work" | LibraryPage;
const TITLE: Record<LibraryPage, string> = { media: "보유 사진 · 영상", refs: "디자인 레퍼런스", shops: "매장별 브랜드 자료", designs: "이전 완성작" };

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
  const [refs, setRefs] = useState<readonly Reference[]>([]);
  const [designs, setDesigns] = useState<readonly SiteDesign[]>([]);
  useEffect(() => {
    if (page === "home") void window.studio.refs().then(setRefs, () => undefined);
  }, [page]);
  const signed = connected === true;
  useEffect(() => {
    if (page !== "home") return;
    let off = false;
    void (signed ? window.studio.designs("") : Promise.resolve([])).then((d) => !off && setDesigns(d ?? []), () => undefined);
    return () => void (off = true);
  }, [page, signed]);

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
  const create = (shop = "", make?: ChannelId) => {
    const p = newProject();
    const known = knownShops(rows ?? []).find((s) => s.name === shop);
    enter(known ? { ...p, brief: { ...p.brief, shop: known.name, ...known.about } } : p, { make });
  };
  /** 자료실에서 고른 사진 · 영상으로 새 작업. 한 가게 것이면 그 가게로 */
  const startWith = async (picked: readonly Held[]) => {
    try {
      const p = newProject();
      const sources = await takeMedia(p.id, picked);
      const names = new Set(picked.map((h) => rows?.find((r) => r.id === h.work)?.shop.trim() ?? ""));
      const known = names.size === 1 ? knownShops(rows ?? []).find((s) => names.has(s.name)) : undefined;
      await window.studio.save(forSave({ ...p, sources, brief: known ? { ...p.brief, shop: known.name, ...known.about } : p.brief }), nextRev());
      openId(p.id);
    } catch {
      setError("자료를 옮기지 못했어요.");
      setPage("home");
    }
  };
  const bring = () => void window.studio.bring().then((id) => id && openId(id), () => setError("PROMO 스튜디오에서 저장한 사본 폴더가 아니에요."));
  useEffect(() => void list(), [list]);
  const home = () =>
    void list().then(() => {
      setOpen(null);
      setPage("home");
    });
  const back = (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b border-line-soft bg-surface px-4">
      <button type="button" aria-label="처음 화면" onClick={() => leave(home)} className="press mr-2 rounded-btn py-2 text-base">
        <Logo />
      </button>
      <h1 className="text-lg font-bold">{single ? single.title || "디자인" : page !== "home" && page !== "work" && TITLE[page]}</h1>
      {single ? (
        <Plain onClick={() => setSingle(null)}>이전 완성작으로</Plain>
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
      {open && <Workspace key={open.project.id} first={open.project} door={open.door} active={page === "work"} connected={connected} onGuard={onGuard} onHome={home} onRefs={() => leave(() => setPage("refs"))} onOpen={openId} />}
      {page === "home" && rows && (
        <Home
          rows={rows}
          designs={designs}
          refs={refs}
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
      {(page === "media" || page === "shops") && (
        <div className="flex h-full flex-col">
          {back}
          <div className="min-h-0 flex-1">{page === "media" ? <Media rows={rows ?? []} onOpen={openId} onStart={startWith} /> : <Shops rows={rows ?? []} onNew={create} onOpen={openId} />}</div>
        </div>
      )}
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
