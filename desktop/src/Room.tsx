import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { BridgeCommand, BridgePhase } from "@/lib/studio/bridge";
import { cn } from "@/lib/utils/cn";
import type { Result } from "./Bar";
import { carryPhotos } from "./carry";
import { More, SaveMark, type MoreItem } from "./controls";
import { ZOOM, childOf, draftName, draftsOf, factsFor, fixText, fixable, notesFor, orderOf, parentOf, statusOf, withBack, withNote, withOrder, type Draft, type Note, type Who } from "./roomDrafts";
import { JobPop, ShopPop } from "./Facts";
import { Mark } from "./icons";
import { MAX_SOURCES, changeBrief, chosen, untouched } from "./project";
import { Talks, VersionLog } from "./RoomLog";
import { RoomFiles, type RoomView } from "./RoomFiles";
import { RoomNotes, RoomWrite } from "./RoomNotes";
import { Act, Count, Line, Quiet, Tool, V } from "./RoomParts";
import { RoomFacts, RoomSend } from "./RoomSend";
import { RoomArts, RoomBrief, RoomSource, type Spot } from "./RoomStage";
import { BackIn, PackOut, useBack } from "./RoomWork";
import { SitePanel } from "./SitePanel";
import type { SiteNow, SiteWant } from "./studio";
import type { Work } from "./useProject";

type RoomProps = {
  work: Work;
  want: SiteWant;
  active: boolean;
  connected: boolean | null;
  /** 이 포스터 말고 이 홍보에서 만든 것 */
  others: readonly Result[];
  more: readonly MoreItem[];
  /** 가져오지 못한 시안 */
  lost: { n: number; again: () => void };
  /** 대화에 다 건네지 못한 자료 */
  missed: string;
  onMissed: () => void;
  /** 만든 뒤 거래 조건이 바뀌었으면 확인한 것으로 적는 일 */
  onChecked?: () => void;
  onNow: (now: SiteNow) => void;
  onHome: () => void;
  onFix: () => void;
  onOpen: (key: string) => void;
  onGet: () => void;
  layOut: { label: string; go: () => void };
  onOriginals: () => void;
  /** 닫았던 대화의 말을 새 대화에 다시 건넨다 */
  onResume?: () => void;
};
type Tab = "chat" | "notes";
const TABS = [
  ["chat", "스튜디오에서 만들기"],
  ["notes", "수정 요청"],
] as const;
const TALK: readonly BridgePhase[] = ["talk", "reading"];
const BUSY: readonly BridgePhase[] = ["making", "photo", "drawing"];
/** 처음 보일 시안: 마지막으로 고친 것, 없으면 첫 시안 */
const leadOf = (mine: readonly Draft[]) => mine.findLast((d) => d.of) ?? mine[0];
const viewOf = (d: Draft | undefined): RoomView => (d ? { at: "draft", draft: d.id } : { at: "brief" });
const tabOf = (v: RoomView, mine: readonly Draft[]): Tab => (v.at === "compare" || (v.at === "draft" && mine.some((d) => d.id === v.draft && (d.of || !d.src))) ? "notes" : "chat");
const cost = (c: string | undefined) => (c ? ` · ${c}` : "");

/** 포스터 제작 · 검토: 왼쪽 파일, 가운데 의뢰와 시안, 오른쪽 제작 대화와 수정 요청 */
export function Room({ work, want, active, connected, others, more, lost, missed, onMissed, onChecked, onNow, onHome, onFix, onOpen, onGet, layOut, onOriginals, onResume }: RoomProps) {
  const { project, change, stamp, saved } = work;
  const { id, sources } = project;
  const design = want.design ?? "";
  const order = orderOf(project, want.key, design);
  /** 사이트 디자인이 없으면 작업자가 보낸 시안은 이 의뢰에 붙는다 */
  const lane = design || want.key;
  const mine = draftsOf(project, lane);
  const facts = factsFor(project, order);
  const setOrder = (part: Parameters<typeof withOrder>[3]) => change((p) => withOrder(p, want.key, design, part));

  // ── 사이트 대화의 상태
  const [site, setSite] = useState<SiteNow | null>(null);
  const tell = useRef(onNow);
  const ask = useRef(want);
  useEffect(() => {
    tell.current = onNow;
    ask.current = want;
  });
  useEffect(
    () =>
      window.studio.onSite((next) => {
        if (next.key !== ask.current.key) return;
        setSite(next);
        if (next.state === "ready") tell.current(next);
      }),
    [],
  );
  const room = site?.state === "ready" ? site.room : null;
  const phase = room?.phase ?? "idle";
  const run = (cmd: BridgeCommand) => void window.studio.doSite(want.key, cmd);

  // ── 보는 것
  const [view, setView] = useState<RoomView>(() => viewOf(leadOf(mine)));
  const [tab, setTab] = useState<Tab>(() => tabOf(viewOf(leadOf(mine)), mine));
  const [scale, setScale] = useState(1);
  const [pins, setPins] = useState(true);
  const [note, setNote] = useState("");
  const [placing, setPlacing] = useState(false);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [box, setBox] = useState<"send" | "facts" | "pack" | "log" | "talks" | null>(null);
  const shut = () => setBox(null);
  const back = useBack(id);
  const [left, setLeft] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const show = (next: RoomView) => {
    setView(next);
    setTab(tabOf(next, mine));
    setScale(1);
    setPlacing(false);
    setSpot(null);
    setNote("");
  };
  const go = (next: RoomView) => {
    show(next);
    setLeft(false);
    const d = next.at === "draft" || next.at === "compare" ? mine.find((x) => x.id === next.draft) : undefined;
    if (d && room?.slots.some((s) => s.slot === d.slot)) run({ do: "pick", slot: d.slot });
  };
  // 새 시안이 오면 그 시안으로. 처음 두 장은 첫 장을 그대로 둔다
  const [count, setCount] = useState(mine.length);
  if (mine.length !== count) {
    setCount(mine.length);
    const last = mine[mine.length - 1];
    if (mine.length > count && (count === 0 || last.of || !last.src || last.n > 2)) show(viewOf(count === 0 ? leadOf(mine) : last));
  }
  const draft = view.at === "draft" || view.at === "compare" ? mine.find((d) => d.id === view.draft) : undefined;
  const source = view.at === "source" ? sources.find((s) => s.id === view.source) : undefined;
  const parent = draft && parentOf(draft, mine);
  const child = draft && childOf(draft, mine);
  const two = view.at === "compare" && parent !== undefined;
  const listed = draft ? notesFor(project, draft, mine) : [];
  const open = listed.filter((n) => !n.done);

  // 대화 칸을 펴지 않아도 사이트 화면은 뒤에서 열어 둔다 (수정 요청을 바로 보낼 수 있게)
  useEffect(() => {
    if (active && connected && tab === "notes" && (design || site)) void window.studio.showSite(ask.current, null);
  }, [active, connected, tab, design, site]);
  useEffect(() => {
    if (!active) return;
    void window.studio.narrow(true);
    return () => void window.studio.narrow(false);
  }, [active]);
  const loose = placing || spot !== null || left;
  useEffect(() => {
    if (!active || !loose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing || (e.target as HTMLElement).closest("dialog")) return;
      setPlacing(false);
      setSpot(null);
      setLeft(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, loose]);

  // ── 수정 요청
  const save = (text: string, by: Who) => {
    const on = mine.find((d) => d.id === spot?.draft) ?? draft;
    if (!on) return;
    change((p) => withNote(p, on, spot, text, new Date().toISOString(), by));
    setSpot(null);
    setPlacing(false);
  };
  const setNotes = (fn: (all: Note[]) => Note[]) => change((p) => ({ ...p, notes: fn(p.notes) }));
  const startPlacing = () => {
    setPlacing((v) => !v);
    setSpot(null);
    setTab("notes");
  };

  // ── 고쳐 그리기: 사이트에 지금 있는 그림만 고칠 수 있다
  const same = Boolean(draft && room?.slots.some((s) => s.slot === draft.slot && s.src === draft.src));
  const canFix = same && phase === "done" && room?.ready === true && open.length > 0 && fixable(open);
  const why = !draft?.src || !open.length || (child && !same) ? "" : !fixable(open) ? "한 번에 400자까지 · 요청 나누기 필요" : connected === false ? "로그인 필요" : phase === "done" && !same ? "최신 시안 선택 필요" : "";
  const fix = () => {
    if (!draft || !canFix) return;
    run({ do: "fix", slot: draft.slot, text: fixText(open) });
    setTab("chat");
  };

  // ── 아래 큰 버튼 하나
  const lead = leadOf(mine);
  const main = ((): { label: string; go?: () => void; busy?: boolean; mark?: "compare" | "next" } | null => {
    if (source) return { label: "의뢰로 돌아가기", go: () => go({ at: "brief" }) };
    if (two && draft) return { label: "수정 시안으로 돌아가기", go: () => go({ at: "draft", draft: draft.id }) };
    if (phase === "photo") return { label: "제작 대화에서 사진 선택 필요" };
    if (BUSY.includes(phase)) return { label: phase === "making" ? "의뢰 정리 중" : mine.length ? "수정 시안 만드는 중" : "포스터 시안 만드는 중", busy: true };
    if (phase === "failed") return { label: `다시 만들기${cost(room?.cost.retry)}`, go: () => run({ do: "retry" }) };
    if (draft && parent) return { label: draftName(parent, mine) === "첫 시안" ? "첫 시안과 비교하기" : `V${parent.n} 시안과 비교하기`, go: () => go({ at: "compare", draft: draft.id }), mark: "compare" };
    if (draft && child) return { label: "수정 시안 보기", go: () => go({ at: "draft", draft: child.id }) };
    if (draft && !draft.src) return null;
    if (draft) return { label: room?.asking ? "수정 요청 확인 중" : `수정 시안 만들기${cost(room?.cost.fix)}`, go: canFix ? fix : undefined, busy: room?.asking };
    if (lead) return { label: lead.of ? "수정 시안 보기" : "첫 시안 보기", go: () => go(viewOf(lead)) };
    return { label: `포스터 시안 만들기${cost(room?.cost.make)}`, go: room?.ready ? () => run({ do: "make" }) : undefined, mark: "next" };
  })();
  const again = draft?.of !== undefined && draft.src !== "" && !two && open.length > 0 && !BUSY.includes(phase) && phase !== "failed";
  const resume = !design && phase === "talk" && !room?.said?.length ? onResume : undefined;

  // ── 받은 자료를 대화에
  const [giving, setGiving] = useState(false);
  const given = source !== undefined && order?.sent.includes(source.id) === true;
  const canGive = TALK.includes(phase) && (room?.photos ?? 0) < 3;
  async function give() {
    if (!source) return;
    setGiving(true);
    const { photos } = await carryPhotos(id, [source], 1).finally(() => setGiving(false));
    if (!photos.length || !(await window.studio.doSite(want.key, { do: "photos", photos }))) return;
    setOrder({ sent: [...new Set([...(order?.sent ?? []), source.id])] });
    go({ at: "brief" });
  }

  /** 보고 있는 시안의 기록을 고친다. 실행 취소에는 들지 않는다 */
  const mark = (part: Partial<Draft>) => stamp((p) => ({ ...p, drafts: p.drafts.map((d) => (d.id === draft?.id ? { ...d, ...part } : d)) }));
  const title = source ? source.shows || source.name : two ? "시안 비교" : draft ? draftName(draft, mine) : "제작 의뢰";
  return (
    <div className="room grid h-full grid-rows-[66px_minmax(0,1fr)] bg-surface">
      <header className="relative z-40 flex items-center gap-[15px] border-b border-line-soft px-[22px] max-[1150px]:gap-2 max-[1150px]:px-4">
        <Tool label="작업 파일 열기" aria-expanded={left} className="min-[941px]:hidden" onClick={() => setLeft((v) => !v)}>
          <Mark name="panel" className="h-[18px] w-[18px]" />
        </Tool>
        <button type="button" aria-label="처음 화면" onClick={onHome} className="press flex shrink-0 items-center gap-2 rounded-[7px]">
          <span className="text-[25px] leading-none font-black tracking-[-0.065em] text-brand-500 max-[940px]:text-[20px]">
            PROMO<span className="text-[var(--color-mark)]">.</span>
          </span>
          <span className="text-[10px] font-semibold tracking-[0.11em] text-muted max-[1150px]:hidden">STUDIO</span>
        </button>
        <span className="h-[22px] w-px shrink-0 bg-line-soft" />
        <nav aria-label="작업" className="flex min-w-0 items-center gap-0.5">
          <ShopPop brief={project.brief} onBrief={(part, key) => change((p) => changeBrief(p, part), key)} />
          <Icon name="chevronRight" className="h-3.5 w-3.5 text-[#8a928a]" />
          <JobPop name={project.name} brief={project.brief} onName={(name) => change({ name }, "name")} onBrief={(part, key) => change((p) => changeBrief(p, part), key)} />
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-[9px]">
          {!untouched(project) && <SaveMark saved={saved} onFix={onFix} />}
          {onChecked && (
            <Quiet className="text-danger" title="거래 조건 바뀜" onClick={onChecked}>
              바뀐 거래 조건 확인함
            </Quiet>
          )}
          <Line title="자료 내려받기" onClick={() => setBox("pack")}>
            <Icon name="download" className="h-4 w-4" />
            <span className="max-[1040px]:sr-only">자료 내려받기</span>
          </Line>
          <Line title="결과 파일 올리기" onClick={back.ask}>
            <Icon name="upload" className="h-4 w-4" />
            <span className="max-[1040px]:sr-only">결과 파일 올리기</span>
          </Line>
          <Act disabled={!draft} onClick={() => setBox("send")}>
            <Mark name="send" className="h-4 w-4" />
            {draft?.of ? "다시 확인 요청" : "확인 요청"}
          </Act>
          <More items={more} />
        </div>
      </header>
      <main className="relative grid min-h-0 grid-rows-[minmax(0,1fr)] grid-cols-[clamp(232px,18vw,285px)_minmax(0,1fr)_clamp(345px,26vw,435px)] max-[1150px]:grid-cols-[204px_minmax(0,1fr)_321px] max-[940px]:grid-cols-[minmax(0,1fr)_320px]">
        <aside aria-label="작업 파일" className={cn("overflow-y-auto border-r border-line-soft bg-[#fcfcfa]", left ? "max-[940px]:absolute max-[940px]:inset-y-0 max-[940px]:left-0 max-[940px]:z-30 max-[940px]:w-[255px] max-[940px]:shadow-[8px_4px_20px_#263c3422]" : "max-[940px]:hidden")}>
          <RoomFiles project={id} view={view} drafts={mine} sources={sources} others={others} facts={facts} order={order} lost={lost.n} full={sources.length >= MAX_SOURCES} onAgain={lost.again} onView={go} onOpen={onOpen} onGet={onGet} onFacts={() => setBox("facts")} />
        </aside>
        <section aria-label={title} className="flex min-h-0 min-w-0 flex-col bg-subtle">
          <div className="flex h-[55px] shrink-0 items-center justify-between gap-2 border-b border-line-soft bg-[#fcfcfa] px-[19px] text-[13px] max-[1150px]:px-3">
            <h2 className="flex min-w-0 items-center gap-2 font-semibold">
              <Mark name="paper" className="h-[17px] w-[17px]" />
              <span className="truncate">{title}</span>
              {source && <V n="원본" />}
              {draft && <V n={two && parent ? `V${parent.n} · V${draft.n}` : draft.n} />}
            </h2>
            {draft ? (
              <span className="flex shrink-0 items-center gap-1">
                <Quiet onClick={() => go({ at: "brief" })}>제작 의뢰</Quiet>
                <Quiet aria-pressed={!pins} className={pins ? "bg-brand-50 text-brand-500" : ""} onClick={() => setPins((v) => !v)}>
                  {pins ? <Icon name="eye" className="h-[17px] w-[17px]" /> : <Mark name="eyeOff" className="h-[17px] w-[17px]" />}
                  {pins ? "주석 숨기기" : "주석 보기"}
                </Quiet>
              </span>
            ) : source ? (
              <Quiet onClick={() => go({ at: "brief" })}>
                의뢰 보기
                <Icon name="chevronRight" className="h-3.5 w-3.5" />
              </Quiet>
            ) : (
              <Quiet disabled={!lead} onClick={() => go(viewOf(lead))}>
                시안 보기
                <Icon name="chevronRight" className="h-3.5 w-3.5" />
              </Quiet>
            )}
          </div>
          {draft ? (
            <RoomArts
              project={id}
              arts={two && parent ? [parent, draft] : [draft]}
              all={mine}
              notes={listed}
              pins={pins}
              active={note}
              placing={placing}
              spot={spot}
              scale={scale}
              onScale={(n) => setScale(Math.min(ZOOM.max, Math.max(ZOOM.min, n)))}
              onPlacing={startPlacing}
              onSpot={(s) => {
                setSpot(s);
                setPlacing(false);
                setPins(true);
                setTimeout(() => input.current?.focus(), 0);
              }}
              onNote={(one) => {
                setNote(one);
                setTab("notes");
              }}
            />
          ) : source ? (
            <RoomSource
              project={id}
              source={source}
              foot={
                <div className="flex items-center gap-2">
                  {(given || canGive || TALK.includes(phase)) && (
                    <Line disabled={!canGive || giving || given} title={!given && !canGive ? "대화 사진 3장까지" : undefined} onClick={() => void give()}>
                      {given ? "대화에 넣음" : "대화에 넣기"}
                    </Line>
                  )}
                  <Quiet onClick={onOriginals}>원본 정리</Quiet>
                </div>
              }
            />
          ) : (
            <RoomBrief project={id} facts={facts} order={order} hero={chosen(project).find((s) => s.kind === "photo") ?? chosen(project)[0]} />
          )}
        </section>
        <aside aria-label="대화와 수정 요청" className="flex min-h-0 flex-col border-l border-line-soft bg-surface">
          <div role="tablist" className="flex h-[55px] shrink-0 gap-6 border-b border-line-soft px-[22px] max-[1150px]:gap-4 max-[1150px]:px-4">
            {TABS.map(([key, label]) => (
              <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={cn("relative flex items-center gap-1.5 text-[14px] hover:text-brand-500", tab === key ? "font-bold text-brand-500 after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-[#263c34]" : "font-medium text-muted")}>
                {key === "chat" ? <Icon name="message" className="h-4 w-4" /> : <Mark name="rows" className="h-4 w-4" />}
                {label}
                {key === "notes" && <Count>{listed.length}</Count>}
              </button>
            ))}
          </div>
          {tab === "chat" && missed && (
            <div role="status" className="flex shrink-0 items-center gap-2 bg-[#f0f3ed] py-1 pr-2 pl-[22px] text-xs text-[#47624e]">
              <span className="line-clamp-2 min-w-0 flex-1" title={missed}>
                {missed}
              </span>
              <Tool label="남은 자료 알림 닫기" onClick={onMissed}>
                <Icon name="x" className="h-4 w-4" />
              </Tool>
            </div>
          )}
          {tab === "chat" ? (
            <div className="min-h-0 flex-1">{active && <SitePanel slim want={want} connected={connected} onNow={() => undefined} onBack={{ label: "받은 자료 정리", go: onOriginals }} other={design ? undefined : layOut} />}</div>
          ) : (
            <RoomNotes
              notes={listed}
              drafts={mine}
              active={note}
              head={
                <div className="flex items-center gap-1 border-b border-line-soft py-2 pr-3 pl-5 text-[13px]">
                  {draft && (
                    <>
                      <b className="mr-1">{`V${draft.n}`}</b>
                      <span className={draft.ok ? "font-semibold text-brand-500" : "text-[#a8441f]"}>{statusOf(draft)}</span>
                      <Quiet onClick={() => setBox("log")}>버전 기록</Quiet>
                    </>
                  )}
                  <Quiet className="ml-auto" onClick={() => setBox("talks")}>
                    받은 메시지 <Count>{order?.talks?.length ?? 0}</Count>
                  </Quiet>
                </div>
              }
              onActive={(n) => {
                // 앞 시안에 남긴 요청이면 그 자리가 보이게 전후를 나란히, 더 앞이면 그 시안으로
                if (draft && n.draft !== draft.id && !(two && n.draft === parent.id)) go(n.draft === parent?.id ? { at: "compare", draft: draft.id } : { at: "draft", draft: n.draft });
                setTab("notes");
                setNote(n.id);
                setPins(true);
              }}
              onDone={(one, done) => setNotes((all) => all.map((n) => (n.id === one ? { ...n, done: done ? new Date().toISOString() : undefined } : n)))}
              onGone={(one) => setNotes((all) => all.filter((n) => n.id !== one))}
            />
          )}
          <div className="shrink-0 border-t border-line-soft px-[18px] pt-3.5 pb-4">
            {tab === "notes" && (
              <div className="mb-[11px]">
                <RoomWrite input={input} off={!draft} placing={placing} placed={spot !== null} onPlacing={startPlacing} onSave={save} />
              </div>
            )}
            {resume && (
              <Line className="mb-2 h-10 w-full" onClick={resume}>
                지난 대화 이어서 작성
              </Line>
            )}
            {again && (
              <Line className="mb-2 h-10 w-full" disabled={!canFix} onClick={fix}>
                {`요청 ${open.length}건으로 새 시안 만들기${cost(room?.cost.fix)}`}
              </Line>
            )}
            {phase === "making" && (
              <Line className="mb-2 h-10 w-full" onClick={() => run({ do: "stop" })}>
                제작 멈추기
              </Line>
            )}
            {main && (
              <Act className="h-[43px] w-full text-[14px]" busy={main.busy} disabled={!main.go} onClick={main.go}>
                {main.label}
                {main.mark === "next" && <Icon name="chevronRight" className="h-4 w-4" />}
                {main.mark === "compare" && <Mark name="compare" className="h-[18px] w-[18px]" />}
              </Act>
            )}
            {phase === "failed" && room?.why && (
              <p role="alert" className="mt-2 text-center text-xs text-danger">
                {room.why}
              </p>
            )}
            {why && <p className="mt-2 text-center text-xs text-muted">{why}</p>}
          </div>
        </aside>
      </main>
      {back.got && (
        <BackIn
          key={back.got.map((g) => g.file ?? g.name).join()}
          project={id}
          got={back.got}
          all={mine}
          draft={draft}
          onAgain={back.ask}
          onClose={back.cancel}
          onPut={(b) => {
            stamp((p) => withBack(withOrder(p, want.key, design, {}), lane, b, new Date().toISOString()));
            back.done();
          }}
        />
      )}
      {box === "pack" && <PackOut project={id} name={project.name} draft={draft} all={mine} notes={listed} facts={facts} order={order} sources={sources} onClose={shut} />}
      {box === "log" && draft && <VersionLog project={id} draft={draft} all={mine} open={open.length} onChange={mark} onClose={shut} />}
      {box === "talks" && <Talks talks={order?.talks ?? []} onAdd={(text) => setOrder({ talks: [...(order?.talks ?? []), { id: crypto.randomUUID(), at: new Date().toISOString(), text }] })} onClose={shut} />}
      {box === "send" && draft && (
        <RoomSend
          project={id}
          draft={draft}
          all={mine}
          notes={listed}
          title={facts.title}
          name={project.name}
          onAsked={(on) => mark({ asked: on ? new Date().toISOString() : undefined })}
          onClose={shut}
        />
      )}
      {box === "facts" && <RoomFacts facts={facts} order={order} open={phase === "talk"} onSave={setOrder} onSay={(text) => run({ do: "say", text })} onClose={shut} />}
    </div>
  );
}
