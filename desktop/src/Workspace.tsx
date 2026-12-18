import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Modal } from "@/components/ui/Modal";
import type { Brief } from "@/lib/reels/brief";
import { byHand, type Source } from "@/lib/reels/source";
import { Bar, type Result } from "./Bar";
import { carryPhotos } from "./carry";
import { CoverRoot, Go, Plain, useCover } from "./controls";
import { blankChat, channelOf, openAt, wantOf, type Door } from "./door";
import { draftsOf, factsFor, lanesOf, leftOrder, withOrder } from "./roomDrafts";
import { AskFact } from "./Facts";
import { AutoMake } from "./AutoMake";
import { Originals, picOf } from "./Originals";
import { OLD, PickOld, takeMedia, type Held } from "./Pick";
import { CHANNELS, FIRST_MAX, MAX_SOURCES, changeBrief, chosen, firstWords, hasStory, lastChange, mediaUrl, readProject, usedBy, type ChannelId, type Project } from "./project";
import { PosterEditor } from "./Poster";
import { firstPoster } from "./PosterView";
import { Reel } from "./Reel";
import { Room } from "./Room";
import { SitePanel } from "./SitePanel";
import { keepSpot, spotOf } from "./spot";
import { Start } from "./Start";
import { Frames } from "./frames";
import type { SiteDesign, SiteNow, SiteWant } from "./studio";
import { useDrafts } from "./useDrafts";
import { useImport } from "./useImport";
import { usePlanner } from "./usePlanner";
import { forSave, useOpened, useProject, useShots } from "./useProject";

/** 저장한 뒤에 go 를 한다. 저장하지 못하면 멈추고 저장 창을 연다 */
export type Guard = (go: () => void) => void;
type WorkspaceProps = {
  first: Project;
  door: Door;
  active: boolean;
  connected: boolean | null;
  onGuard: (g: Guard | null) => void;
  onHome: () => void;
  onRefs: () => void;
  /** 다른 작업 열기 */
  onOpen: (id: string) => void;
};
/** 저장이 막혀 멈춘 이동. go 가 없으면 편집하던 중이다 */
type Stuck = { go?: () => void; quit?: boolean };
const CARRY = { poster: 3, cards: 6, blog: 6 } as const;

export const Workspace = (props: WorkspaceProps) => (
  <CoverRoot>
    <Inside {...props} />
  </CoverRoot>
);

/** 연 홍보 건 하나. 원본 · 릴스 · 사이트에서 만든 것을 오간다. 저장하지 못한 채로는 나가지 않는다 */
function Inside({ first, door, active, connected, onGuard, onHome, onRefs, onOpen }: WorkspaceProps) {
  const [start] = useState(() => readProject(first));
  const work = useProject(start);
  const { project, change, stamp, undo, redo, flush, flushNow, saved, wrote } = work;
  const { id, brief, sources } = project;
  const { opened, lost } = useOpened(project);
  const [frames] = useState(() => new Frames(id));
  useShots(project, stamp);
  const drafts = useDrafts(work);
  const planner = usePlanner(work, active, connected === true, lost);

  // ── 지금 보는 것: "originals" · "reel" · "poster" · 사이트 화면의 key
  const [spot] = useState(() => spotOf(id));
  const [designs, setDesigns] = useState<SiteDesign[]>([]);
  const [begun] = useState(() => openAt(id, start, door, spot));
  /** 연 사이트 화면. 만들던 중이면 아직 디자인 번호가 없다 */
  const [wants, setWants] = useState<SiteWant[]>(begun.wants);
  /** 담당자가 손을 댄 대화의 key. 손대지 않은 빈 대화는 결과물 줄에 두지 않는다 */
  const [talked, setTalked] = useState<readonly string[]>(() => door.chats?.map((c) => c.key) ?? []);
  /** 대화에 다 건네지 못한 자료. 대화의 key 마다 */
  const [missed, setMissed] = useState<Record<string, string>>({});
  const [at, setNow] = useState<string>(begun.at);
  // 만들기 전으로 실행 취소하면 원본으로
  const now = (at === "reel" && !project.edit) || (at === "poster" && !project.poster) ? "originals" : at;
  const [picked, setPicked] = useState(spot.source ?? "");
  const [round, setRound] = useState(0);
  const [carrying, setCarrying] = useState(false);
  const go = (next: string, w = wants.find((x) => x.key === next)) => {
    setNow(next);
    if (w && w.page !== "designs") keepSpot(id, { stage: "site", design: w.design, page: w.page });
    else keepSpot(id, { stage: next === "reel" || next === "poster" ? next : "originals" });
  };
  const pick = useCallback(
    (source: string) => {
      setPicked(source);
      keepSpot(id, { source });
    },
    [id],
  );
  const get = useImport(work, pick);
  // 자료부터 시작: 파일 고르기를 취소하면 처음 화면에 그대로. 열지 못한 파일이 있으면 남아서 까닭을 보인다
  const asked = useRef(false);
  const stay = useRef(false);
  useEffect(() => void (stay.current = get.incoming.length > 0 || sources.length > 0));
  useEffect(() => {
    if (!door.get || asked.current) return;
    asked.current = true;
    if (door.get.length) void get.drop(door.get);
    else void get.pick().then(() => setTimeout(() => !stay.current && onHome(), 60));
  }, [door.get, get, onHome]);

  const load = useCallback(() => void window.studio.designs(id).then((rows) => rows && setDesigns(rows), () => undefined), [id]);
  useEffect(() => {
    if (active && connected) load();
  }, [active, connected, load, now]);
  const want = wants.find((w) => w.key === now);
  const onNow = (next: SiteNow) => {
    if (next.used || next.design) {
      setTalked((all) => (all.includes(next.key) ? all : [...all, next.key]));
      if (want && want.page !== "designs") keepSpot(id, { stage: "site", design: next.design || want.design, page: want.page });
      if (!want?.design && !project.chatAt) stamp((p) => ({ ...p, chatAt: p.chatAt || new Date().toISOString() }));
    }
    if (!next.design || want?.design === next.design) return;
    // 만들던 것이 저장됐다: 이제 그 디자인으로 부른다 (화면은 그대로)
    setWants((all) => all.map((w) => (w.key === next.key ? { ...w, design: next.design, first: undefined } : w)));
    load();
  };
  const openDesign = (d: SiteDesign) => {
    const held = wants.find((w) => w.design === d.id);
    const next = held ?? wantOf(id, d);
    if (!held) setWants((all) => [...all, next]);
    setNow(next.key);
    keepSpot(id, { stage: "site", design: d.id, page: channelOf(d) });
  };
  /** 고른 형식. 자료가 없으면 시작하는 방법부터 보인다. 포스터는 바로 대화를 열고, 직접 배치할 때만 여기로 온다 */
  const [aim, setAim] = useState<ChannelId | null>(door.make && door.make !== "poster" && !start.sources.length ? door.make : null);
  /** 릴스 자동 제작 창 */
  const [autoOpen, setAutoOpen] = useState(false);
  function begin(c: ChannelId) {
    if (c === "poster") return void make(c);
    if (c === "reels" ? chosen(project).length : sources.length || brief.notice.trim()) return void make(c);
    if (!sources.length) setAim(c);
    go("originals");
  }
  // 자료를 넣은 뒤에 이어서 만든다 (넣은 자료가 작업에 들어온 다음 차례에)
  const [due, setDue] = useState<{ c: ChannelId } | null>(null);
  const proceed = (c: ChannelId) => (c === "poster" ? layOut() : make(c));
  const making = useRef(proceed);
  useEffect(() => void (making.current = proceed));
  useEffect(() => {
    if (due) void making.current(due.c);
  }, [due]);
  const after = (c: ChannelId, got: readonly Source[]) => {
    if (!got.length) return;
    setAim(null);
    setDue({ c });
  };
  const take = async (picked: readonly Held[]) => {
    const got = await takeMedia(id, picked).catch(() => []);
    if (got.length) change((p) => ({ ...p, sources: [...p.sources, ...got].slice(0, MAX_SOURCES) }));
    return got;
  };
  /** 하나를 옮기는 동안 또 눌러도 대화는 하나 */
  const moving = useRef(false);
  async function make(c: ChannelId) {
    if (moving.current) return;
    setAim(null);
    if (!project.channels.includes(c)) change((p) => ({ ...p, channels: [...p.channels, c] }));
    if (c === "reels") {
      // 처음 만드는 릴스는 자동 제작부터
      if (!project.edit) return setAutoOpen(true);
      return go("reel");
    }
    // 건넬 것이 없으면 빈 대화로. 열어만 둔 빈 대화가 있으면 그것을 쓴다
    if (c === "poster" && !hasStory(project)) {
      const idle = wants.find((w) => w.page === c && !w.design && !w.first && !talked.includes(w.key));
      const next = idle ?? blankChat(id);
      if (!idle) setWants((all) => [...all, next]);
      return go(next.key, next);
    }
    moving.current = true;
    setCarrying(true);
    const { photos, left } = await carryPhotos(id, chosen(project), CARRY[c]).finally(() => {
      setCarrying(false);
      moving.current = false;
    });
    const text = firstWords(brief, c);
    const next: SiteWant = { key: `${c}-${crypto.randomUUID()}`, page: c, work: id, first: { text, photos } };
    const lost = [left.length > 0 && `대화에 넣은 사진 ${photos.length}장 · 남은 자료 ${left.length}개: ${left.map((s) => s.shows || s.name).join(", ")}`, text.length > FIRST_MAX && `대화에 넣은 메모 앞 ${FIRST_MAX.toLocaleString("ko-KR")}자`].filter(Boolean).join(" · ");
    if (c === "poster") {
      if (lost) setMissed((all) => ({ ...all, [next.key]: lost }));
      stamp((p) => withOrder(p, next.key, "", { first: { sent: text, show: project.brief.notice }, sent: chosen(project).filter((s) => !left.includes(s)).map((s) => s.id) }));
    }
    setWants((all) => [...all, next]);
    go(next.key, next);
  }
  /** 만들기 전에 닫은 포스터 대화를 이어 간다. 담당자가 누를 때만 말을 건넨다 */
  const held = leftOrder(project, wants.map((w) => w.key));
  async function resume() {
    if (moving.current || !held) return;
    const text = held.said.join("\n");
    moving.current = true;
    const { photos } = await carryPhotos(id, chosen(project), CARRY.poster).finally(() => (moving.current = false));
    const next: SiteWant = { key: `poster-${crypto.randomUUID()}`, page: "poster", work: id, first: { text: text.slice(0, FIRST_MAX), photos } };
    stamp((p) => withOrder({ ...p, orders: p.orders.filter((o) => o.key !== held.key) }, next.key, "", { ...held, key: next.key, said: [text], first: { sent: text, show: factsFor(p, held).said } }));
    setWants((all) => [...all.filter((w) => w.key !== now), next]);
    go(next.key, next);
  }
  /** 직접 배치: 이 프로그램의 편집기에서 사진과 글을 놓는다. 넣은 것이 없으면 사진 · 글 · 이전 포스터부터 고른다 */
  async function layOut() {
    if (moving.current) return;
    setAim(null);
    if (!project.poster) {
      moving.current = true;
      const poster = await firstPoster(project).finally(() => (moving.current = false));
      change((p) => (p.poster ? p : { ...p, poster }));
    }
    go("poster");
  }
  const toLayOut = () => {
    if (project.poster || hasStory(project)) return void layOut();
    setAim("poster");
    go("originals");
  };
  const [old, setOld] = useState(false);
  const copyOld = (from: string, stage: "poster" | "reel") => void window.studio.copy(from).then((next) => (keepSpot(next, { stage }), onOpen(next)), () => undefined);

  // ── 위 한 줄
  const using = chosen(project);
  const oneOf = (s: Source | undefined) => (s ? picOf(id, s) : "");
  const lead = project.edit && sources.find((s) => s.id === project.edit?.cuts[0]?.source);
  const changed = (d: SiteDesign) => project.factsAt > d.updatedAt && project.factsAt > (project.checked[d.id] ?? "");
  // 작업자가 보낸 시안만 있는 의뢰. 다시 열어도 결과물 줄에 남는다
  const lanes = lanesOf(project).map((o) => o.key);
  const loose = wants.filter((w) => !lanes.includes(w.key) && (w.design ? !designs.some((d) => d.id === w.design) : w.first || w.key === now || talked.includes(w.key)));
  const results: Result[] = [
    { key: "originals", name: "원본", channel: "originals", pic: oneOf(using[0] ?? sources[0]) },
    ...(project.edit ? [{ key: "reel", name: CHANNELS.reels, channel: "reels" as const, pic: lead ? lead.thumb : "" }] : []),
    ...(project.poster ? [{ key: "poster", name: "직접 배치 포스터", channel: "poster" as const, pic: oneOf(sources.find((s) => s.id === project.poster?.outs.door.photo.source)) }] : []),
    ...designs.map((d) => ({ key: wants.find((w) => w.design === d.id)?.key ?? `design-${d.id}`, name: CHANNELS[channelOf(d)], channel: channelOf(d), pic: d.thumb ?? "", old: changed(d) })),
    ...loose.map((w) => ({ key: w.key, name: CHANNELS[w.page as ChannelId], channel: w.page as ChannelId, pic: "" })),
    ...lanes.map((key) => ({ key, name: CHANNELS.poster, channel: "poster" as const, pic: mediaUrl(id, draftsOf(project, key).at(-1)?.file ?? "") })),
  ];
  const made = [...new Set(results.flatMap((r) => (r.channel === "originals" ? [] : [r.channel])))];
  const [stuck, setStuck] = useState<Stuck | null>(null);
  const guard = useCallback<Guard>((then) => void flush().then((ok) => (ok ? then() : setStuck({ go: then }))), [flush]);
  const openResult = (key: string) => {
    const d = designs.find((x) => `design-${x.id}` === key);
    if (d) return openDesign(d);
    if (lanes.includes(key) && !wants.some((w) => w.key === key)) {
      const lane: SiteWant = { key, page: "poster", work: id };
      setWants((all) => [...all, lane]);
      return go(key, lane);
    }
    go(key);
  };
  const check = (one: string) => stamp((p) => ({ ...p, checked: { ...p.checked, [one]: new Date().toISOString() } }));
  const layingOut = { label: project.poster ? "직접 배치 포스터 열기" : "포스터 직접 배치", go: toLayOut };
  const bar = (right: ReactNode) => (
    <Bar
      work={work}
      results={results}
      now={now}
      pic={oneOf(using[0])}
      onHome={() => guard(onHome)}
      onFix={() => setStuck({})}
      onOpen={openResult}
      onMake={begin}
    >
      {right}
    </Bar>
  );

  // ── 저장이 막혔을 때
  /** 사본을 저장한 폴더. 빈 글 = 그것도 못 함 */
  const [copied, setCopied] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const letGo = useRef(false);
  useCover(stuck !== null || old || autoOpen);
  const [told, setTold] = useState(false);
  // 저장이 처음 막혔을 때 한 번 알린다
  if (saved === "failed" && !told) {
    setTold(true);
    setStuck((s) => s ?? {});
  }
  if (saved === "saved" && told) setTold(false);
  useEffect(() => {
    onGuard(guard);
    return () => onGuard(null);
  }, [guard, onGuard]);
  const close = useCallback(() => {
    letGo.current = true;
    window.close();
  }, []);
  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (letGo.current || flushNow()) return;
      e.preventDefault();
      setStuck({ go: close, quit: true });
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [flushNow, close]);
  const dismiss = () => {
    setStuck(null);
    setCopied(null);
  };
  const goOn = () => {
    dismiss();
    stuck?.go?.();
  };
  async function retry() {
    setBusy(true);
    const ok = await flush();
    setBusy(false);
    if (ok) goOn();
  }
  async function copyAway() {
    setBusy(true);
    const to = await window.studio.saveCopy(forSave(project)).catch(() => "");
    setBusy(false);
    if (to !== null) setCopied(to);
  }
  const undone = stuck && lastChange(wrote, project);

  // ── 어느 화면에서나 쓰는 키: 가져오기 · 저장 · 실행 취소
  const getFiles = aim ? () => void get.pick().then((got) => after(aim, got)) : () => void get.pick();
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.isComposing || (e.target as HTMLElement).closest("dialog")) return;
      const key = e.key.toLowerCase();
      const writing = (e.target as HTMLElement).closest("input:not([type=range]), textarea");
      const act = key === "o" ? getFiles : key === "s" ? () => void flush() : writing ? null : key === "z" ? (e.shiftKey ? redo : undo) : key === "y" ? redo : null;
      if (!act) return;
      e.preventDefault();
      act();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, getFiles, flush, undo, redo]);

  const [fact, setFact] = useState<keyof Brief | null>(null);
  const [gone, setGone] = useState("");
  useEffect(() => {
    if (!gone) return;
    const timer = setTimeout(() => setGone(""), 6000);
    return () => clearTimeout(timer);
  }, [gone]);
  const design = want?.design ? designs.find((d) => d.id === want.design) : undefined;

  return (
    <div
      hidden={!active}
      className="h-full"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void get.drop([...e.dataTransfer.files]).then((added) => aim && after(aim, added));
      }}
    >
      {now === "originals" && (
        <div className="flex h-full flex-col">
          {bar(null)}
          <div className="relative min-h-0 flex-1">
            {aim && !sources.length && !get.incoming.some((o) => o.file && !o.why) ? (
              <Start
                channel={aim}
                connected={connected === true}
                get={get}
                onMedia={() => void get.pick().then((got) => after(aim, got))}
                onTake={(picked) => void take(picked).then((got) => after(aim, got))}
                onWords={() => void proceed(aim)}
                onCopy={(from) => copyOld(from, aim === "reels" ? "reel" : "poster")}
                onSite={(d) => (setAim(null), openDesign(d))}
                onBack={() => (setAim(null), aim === "poster" && void make(aim))}
              />
            ) : (
            <Originals
              project={project}
              frames={frames}
              lost={lost}
              get={get}
              picked={picked}
              made={made}
              looking={planner.looking}
              look={planner.look}
              onPick={pick}
              onSource={(one, part, key) => change((p) => ({ ...p, sources: p.sources.map((s) => (s.id === one ? byHand(s, part) : s)) }), key)}
              onUse={(one, on) => change((p) => ({ ...p, sources: p.sources.map((s) => (s.id === one ? { ...s, off: on ? undefined : true } : s)) }))}
              onDrop={(one) => {
                if (usedBy(project, one)) return;
                change((p) => ({ ...p, sources: p.sources.filter((s) => s.id !== one) }));
                setGone("원본 삭제됨");
              }}
              onWrite={(notice) => change((p) => changeBrief(p, { notice }), "notice")}
              onMake={begin}
              onLook={() => void planner.analyse()}
            />
            )}
            {gone && (
              <div role="status" className="absolute right-4 bottom-40 z-30 flex h-11 items-center rounded-btn bg-ink pr-1 pl-4 text-sm font-semibold text-white">
                {gone}
                <button
                  type="button"
                  onClick={() => {
                    undo();
                    setGone("");
                  }}
                  className="press ml-3 rounded-btn px-3 py-2 underline underline-offset-4"
                >
                  실행 취소
                </button>
              </div>
            )}
            {carrying && (
              <p role="status" className="absolute inset-0 z-30 grid place-items-center bg-line-soft/90 text-base">
                자료 옮기는 중
              </p>
            )}
          </div>
        </div>
      )}
      {project.edit && (
        <div hidden={now !== "reel"} className="h-full">
          <Reel
            key={round}
            work={work}
            edit={project.edit}
            media={opened}
            frames={frames}
            planner={planner}
            off={!active || now !== "reel" || stuck !== null || fact !== null}
            connected={connected === true}
            ask={door.ask ?? null}
            bar={bar}
            onFact={setFact}
            onGet={() => void get.pick()}
            onRefs={onRefs}
            onStart={(plan) => {
              keepSpot(id, { t: undefined, cut: undefined });
              change((p) => ({ ...p, edit: { ...plan, cuts: plan.cuts.map((c) => ({ ...c, id: crypto.randomUUID() })) } }));
              setRound((n) => n + 1);
            }}
          />
        </div>
      )}
      {project.poster && now === "poster" && <PosterEditor work={work} poster={project.poster} frames={frames} others={[...new Set(designs.map(channelOf))]} off={!active || stuck !== null} onGet={get.pick} bar={bar} />}
      {want?.page === "poster" && (
        <Room
          key={want.key}
          work={work}
          want={want}
          active={active}
          connected={connected}
          others={results.filter((r) => r.key !== now && r.channel !== "originals")}
          lost={{ n: drafts.lost, again: drafts.again }}
          missed={missed[want.key] ?? ""}
          onMissed={() => setMissed((all) => ({ ...all, [want.key]: "" }))}
          onChecked={design && changed(design) ? () => check(design.id) : undefined}
          more={[
            ...(["reels", "cards", "blog"] as const).map((c) => ({ label: `${CHANNELS[c]} 만들기`, onClick: () => begin(c) })),
            { label: "포스터 하나 더", onClick: () => begin("poster") },
            { label: layingOut.label, onClick: layingOut.go },
            { label: OLD.poster, onClick: () => setOld(true) },
            { label: "원본 정리", onClick: () => go("originals") },
          ]}
          onNow={onNow}
          onHome={() => guard(onHome)}
          onFix={() => setStuck({})}
          onOpen={openResult}
          onGet={() => void get.pick()}
          layOut={layingOut}
          onOriginals={() => go("originals")}
          onResume={held && (() => void resume())}
        />
      )}
      {want && want.page !== "poster" && (
        <div className="flex h-full flex-col">
          {bar(
            design && changed(design) ? (
              <Plain className="text-danger" title="거래 조건 바뀜" onClick={() => check(design.id)}>
                바뀐 거래 조건 확인함
              </Plain>
            ) : null,
          )}
          <div className="min-h-0 flex-1">{active && <SitePanel key={want.key} want={want} connected={connected} onNow={onNow} onBack={{ label: "원본으로 돌아가기", go: () => go("originals") }} />}</div>
        </div>
      )}
      <PickOld
        channel={old ? "poster" : null}
        connected={connected === true}
        onClose={() => setOld(false)}
        onCopy={(from) => {
          setOld(false);
          guard(() => copyOld(from, "poster"));
        }}
        onSite={(d) => {
          setOld(false);
          openDesign(d);
        }}
      />
      <AutoMake
        open={autoOpen}
        brief={brief}
        using={chosen(project).length}
        focus={project.focus}
        seconds={project.seconds}
        onFocus={(focus) => change({ focus }, "focus")}
        onSeconds={(seconds) => change((p) => ({ ...p, seconds }), "seconds")}
        connected={connected === true}
        planner={planner}
        onBrief={(part, key) => change((p) => changeBrief(p, part), key)}
        onDone={() => {
          setAutoOpen(false);
          go("reel");
        }}
        onManual={() => {
          setAutoOpen(false);
          if (!project.edit) planner.first();
          go("reel");
        }}
        onClose={() => setAutoOpen(false)}
      />
      <AskFact name={fact} brief={brief} onBrief={(part, key) => change((p) => changeBrief(p, part), key)} onClose={() => setFact(null)} />
      <Modal
        open={stuck !== null}
        onClose={dismiss}
        title="마지막 수정을 저장하지 못했어요"
        footer={
          <>
            <Plain className="h-11! border border-line" disabled={busy} onClick={() => void copyAway()}>
              다른 위치에 사본 저장
            </Plain>
            <Go busy={busy} onClick={() => void retry()}>
              다시 저장
            </Go>
          </>
        }
      >
        <div className="space-y-5">
          <p className="text-base leading-relaxed text-body">저장 공간과 폴더를 확인한 뒤 다시 시도해 주세요. 지금 편집한 내용은 이 창에 남아 있어요.</p>
          {undone && (
            <div className="flex items-center gap-4">
              <span className="h-20 w-20 shrink-0 overflow-hidden rounded-btn bg-subtle">{undone.thumb && <img src={undone.thumb} alt="" className="h-full w-full object-cover" />}</span>
              <p className="min-w-0">
                <b className="block text-base break-keep">{undone.where}</b>
                <span className="block text-sm text-muted">{undone.what}</span>
              </p>
            </div>
          )}
          {copied && (
            <p role="status" className="text-sm break-all">
              <b className="mr-2">사본 저장됨</b>
              {copied}
            </p>
          )}
          {copied === "" && (
            <p role="alert" className="text-sm text-danger">
              고른 폴더에도 저장하지 못했어요. 다른 폴더를 골라 주세요.
            </p>
          )}
          <div className="-mx-3 flex">
            <Plain onClick={dismiss}>편집으로 돌아가기</Plain>
            {/* 사본을 남겼거나 사본조차 남기지 못했을 때만 저장하지 않고 옮길 수 있다 */}
            {stuck?.go && copied !== null && <Plain onClick={goOn}>{copied ? (stuck.quit ? "프로그램 닫기" : "사본 남기고 이동") : "저장하지 않고 나가기"}</Plain>}
          </div>
        </div>
      </Modal>
    </div>
  );
}
