import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { BridgeCommand, BridgePhase } from "@/lib/studio/bridge";
import { cn } from "@/lib/utils/cn";
import type { Result } from "./Bar";
import { carryPhotos } from "./carry";
import { More, SaveMark, type MoreItem } from "./controls";
import { ZOOM, draftName, draftsOf, factsFor, fixText, fixable, notesFor, orderOf, parentOf, statusOf, withBack, withNote, withOrder, type Draft, type Note, type Who } from "./roomDrafts";
import { JobPop, ShopPop } from "./Facts";
import { Mark } from "./icons";
import { MAX_SOURCES, changeBrief, chosen, untouched } from "./project";
import { Talks, VersionLog } from "./RoomLog";
import { RoomFiles, type RoomView } from "./RoomFiles";
import { RoomNotes, RoomWrite } from "./RoomNotes";
import { Act, Lead, Line, Quiet, Tool } from "./RoomParts";
import { RoomFacts, RoomSend } from "./RoomSend";
import { ColorPane, FixRows, PaneHead, PhotoPane, RoomInfo, TextPane, type Pane } from "./RoomSide";
import { RoomArts, RoomBrief, RoomSource, RoomThumbs, type Spot } from "./RoomStage";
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
const TALK: readonly BridgePhase[] = ["talk", "reading"];
const BUSY: readonly BridgePhase[] = ["making", "photo", "drawing"];
const PANES: Record<Exclude<Pane, "info">, string> = { photo: "사진 교체", text: "문구 수정", color: "색상 변경", notes: "수정 요청" };
/** 처음 보일 시안: 마지막으로 고친 것, 없으면 첫 시안 */
const leadOf = (mine: readonly Draft[]) => mine.findLast((d) => d.of) ?? mine[0];
const viewOf = (d: Draft | undefined): RoomView => (d ? { at: "draft", draft: d.id } : { at: "brief" });
const cost = (c: string | undefined) => (c ? ` · ${c}` : "");

/** 포스터 제작 · 검토: 왼쪽 제작 대화, 가운데 시안, 오른쪽 제작 정보와 시안 수정 */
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
  const [pane, setPane] = useState<Pane>("info");
  const [scale, setScale] = useState(1);
  const [pins, setPins] = useState(true);
  const [note, setNote] = useState("");
  const [placing, setPlacing] = useState(false);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [box, setBox] = useState<"send" | "facts" | "pack" | "log" | "talks" | null>(null);
  const shut = () => setBox(null);
  const back = useBack(id);
  const [files, setFiles] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const show = (next: RoomView) => {
    setView(next);
    setScale(1);
    setPlacing(false);
    setSpot(null);
    setNote("");
  };
  const go = (next: RoomView) => {
    show(next);
    setFiles(false);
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
  const two = view.at === "compare" && parent !== undefined;
  const listed = draft ? notesFor(project, draft, mine) : [];
  const open = listed.filter((n) => !n.done);

  useEffect(() => {
    if (!active) return;
    void window.studio.narrow(true);
    return () => void window.studio.narrow(false);
  }, [active]);
  const loose = placing || spot !== null || files;
  useEffect(() => {
    if (!active || !loose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing || (e.target as HTMLElement).closest("dialog")) return;
      setPlacing(false);
      setSpot(null);
      setFiles(false);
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
    setPane("notes");
  };

  // ── 고쳐 그리기: 사이트에 지금 있는 그림만 고칠 수 있다
  const same = Boolean(draft && room?.slots.some((s) => s.slot === draft.slot && s.src === draft.src));
  const drawing = BUSY.includes(phase) || room?.asking === true;
  const canEdit = same && phase === "done" && room?.ready === true && !room.asking;
  const editWhy = !draft ? "시안 선택 필요" : !draft.src ? "받은 파일 시안 · 수정 요청으로" : connected === false ? "로그인 필요" : drawing ? "" : !same ? "최신 시안 선택 필요" : "";
  const canFix = canEdit && open.length > 0 && fixable(open);
  const why = !draft?.src || !open.length ? "" : !fixable(open) ? "한 번에 400자까지 · 요청 나누기 필요" : editWhy;
  const fix = () => {
    if (!draft || !canFix) return;
    run({ do: "fix", slot: draft.slot, text: fixText(open) });
  };
  const tool = {
    ready: canEdit,
    why: editWhy,
    cost: room?.cost.fix ?? "",
    busy: drawing,
    onRun: (text: string, photo?: string) => {
      if (!draft || !canEdit) return;
      run({ do: "fix", slot: draft.slot, text, ...(photo ? { photo } : {}) });
      setPane("info");
    },
  };

  // ── 오른쪽 아래 동작
  const lead = leadOf(mine);
  const coming = room?.slots.filter((s) => s.state === "loading").length ?? 0;
  const main = ((): { label: string; go?: () => void; busy?: boolean } | null => {
    if (phase === "photo") return { label: "제작 대화에서 사진 선택 필요" };
    if (BUSY.includes(phase)) return { label: phase === "making" ? "의뢰 정리 중" : mine.length ? "시안 만드는 중" : "포스터 시안 만드는 중", busy: true };
    if (phase === "failed") return { label: `다시 만들기${cost(room?.cost.retry)}`, go: () => run({ do: "retry" }) };
    if (!mine.length) return { label: `포스터 시안 만들기${cost(room?.cost.make)}`, go: room?.ready ? () => run({ do: "make" }) : undefined };
    return null;
  })();
  const again = draft?.src !== undefined && draft.src !== "" && open.length > 0 && !drawing && phase !== "failed";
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
  const roomMore: MoreItem[] = [
    { label: "작업 파일", onClick: () => setFiles(true) },
    { label: "자료 내려받기", onClick: () => setBox("pack") },
    { label: "결과 파일 올리기", onClick: back.ask },
    { label: "버전 기록", onClick: () => setBox("log"), disabled: !draft },
    { label: `받은 메시지 ${order?.talks?.length ?? 0}건`, onClick: () => setBox("talks") },
    ...(draft ? [{ label: "제작 의뢰 보기", onClick: () => go({ at: "brief" }) }] : []),
    ...more.filter((m) => m.label !== layOut.label),
  ];
  return (
    <div className="room grid h-full grid-rows-[60px_minmax(0,1fr)] bg-surface">
      <header className="relative z-40 flex items-center gap-4 border-b border-line-soft px-6 max-[1150px]:gap-2 max-[1150px]:px-4">
        <button type="button" aria-label="처음 화면" onClick={onHome} className="press flex shrink-0 items-baseline gap-2 rounded-[7px]">
          <span className="text-[24px] leading-none font-black tracking-[-0.06em] text-ink">
            PROMO<span className="text-brand-500">.</span>
          </span>
          <span className="text-[17px] font-semibold max-[1150px]:hidden">스튜디오</span>
        </button>
        <span className="h-[20px] w-px shrink-0 bg-line" />
        <nav aria-label="작업" className="flex min-w-0 items-center gap-0.5">
          <ShopPop brief={project.brief} onBrief={(part, key) => change((p) => changeBrief(p, part), key)} />
          <span className="text-muted">/</span>
          <JobPop name={project.name} brief={project.brief} onName={(name) => change({ name }, "name")} onBrief={(part, key) => change((p) => changeBrief(p, part), key)} />
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-2.5">
          {!untouched(project) && <SaveMark saved={saved} onFix={onFix} />}
          {onChecked && (
            <Quiet className="text-danger" title="거래 조건 바뀜" onClick={onChecked}>
              바뀐 거래 조건 확인함
            </Quiet>
          )}
          <Line className="h-10 px-4 text-[15px]" title={layOut.label} onClick={layOut.go}>
            직접 편집
          </Line>
          <Lead disabled={!draft} onClick={() => setBox("send")}>
            {draft?.asked ? "다시 검토 요청" : "검토 요청"}
          </Lead>
          <More items={roomMore} />
        </div>
      </header>
      <main className="relative grid min-h-0 grid-rows-[minmax(0,1fr)] grid-cols-[clamp(300px,25vw,400px)_minmax(0,1fr)_clamp(300px,24vw,390px)] max-[1150px]:grid-cols-[280px_minmax(0,1fr)_290px]">
        <aside aria-label="제작 대화" className="flex min-h-0 flex-col border-r border-line-soft bg-surface">
          <h2 className="shrink-0 px-6 pt-6 pb-2 text-[22px] font-bold tracking-[-0.03em]">제작 대화</h2>
          {missed && (
            <div role="status" className="mx-4 flex shrink-0 items-center gap-2 rounded-[8px] bg-subtle py-1 pr-1 pl-3 text-xs text-body">
              <span className="line-clamp-2 min-w-0 flex-1" title={missed}>
                {missed}
              </span>
              <Tool label="남은 자료 알림 닫기" onClick={onMissed}>
                <Icon name="x" className="h-4 w-4" />
              </Tool>
            </div>
          )}
          <div className="min-h-0 flex-1">{active && <SitePanel slim want={want} connected={connected} onNow={() => undefined} onBack={{ label: "받은 자료 정리", go: onOriginals }} other={design ? undefined : layOut} />}</div>
          {(resume || phase === "making") && (
            <div className="shrink-0 space-y-2 border-t border-line-soft px-4 py-3">
              {resume && (
                <Line className="h-10 w-full" onClick={resume}>
                  지난 대화 이어서 작성
                </Line>
              )}
              {phase === "making" && (
                <Line className="h-10 w-full" onClick={() => run({ do: "stop" })}>
                  제작 멈추기
                </Line>
              )}
            </div>
          )}
        </aside>
        <section aria-label={title} className="relative flex min-h-0 min-w-0 flex-col bg-[#ececec]">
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
                setPane("notes");
              }}
              extra={
                <>
                  {parent && (
                    <Tool label={two ? "비교 닫기" : `V${parent.n} 시안과 비교`} on={two} onClick={() => go(two ? { at: "draft", draft: draft.id } : { at: "compare", draft: draft.id })}>
                      <Mark name="compare" className="h-[17px] w-[17px]" />
                    </Tool>
                  )}
                  {listed.length > 0 && (
                    <Tool label={pins ? "주석 숨기기" : "주석 보기"} on={pins} onClick={() => setPins((v) => !v)}>
                      {pins ? <Icon name="eye" className="h-[17px] w-[17px]" /> : <Mark name="eyeOff" className="h-[17px] w-[17px]" />}
                    </Tool>
                  )}
                  {(parent || listed.length > 0) && <span className="my-1 h-px w-[17px] bg-line-soft" />}
                </>
              }
              foot={<RoomThumbs project={id} drafts={mine} on={draft.id} coming={coming} onPick={(d) => go({ at: "draft", draft: d.id })} />}
            />
          ) : source ? (
            <RoomSource
              project={id}
              source={source}
              foot={
                <div className="flex items-center gap-2">
                  <Line onClick={() => go({ at: "brief" })}>의뢰로 돌아가기</Line>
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
            <>
              <RoomBrief project={id} facts={facts} order={order} hero={chosen(project).find((s) => s.kind === "photo") ?? chosen(project)[0]} />
              {(mine.length > 0 || coming > 0) && <RoomThumbs project={id} drafts={mine} on="" coming={coming} onPick={(d) => go({ at: "draft", draft: d.id })} />}
            </>
          )}
        </section>
        <aside aria-label="제작 정보와 시안 수정" className="flex min-h-0 flex-col border-l border-line-soft bg-surface">
          {pane === "info" ? (
            <div className="min-h-0 flex-1 overflow-y-auto">
              <RoomInfo facts={facts} order={order} onEdit={() => setBox("facts")} />
              {mine.length > 0 && <FixRows notes={listed.length} onPane={setPane} />}
            </div>
          ) : (
            <>
              <PaneHead title={PANES[pane]} onBack={() => setPane("info")}>
                {pane !== "notes" && draft && <span className="ml-auto text-[13px] text-muted">{`V${draft.n} ${draftName(draft, mine)}`}</span>}
              </PaneHead>
              {pane === "photo" && <PhotoPane project={id} sources={chosen(project)} fix={tool} />}
              {pane === "text" && <TextPane fix={tool} />}
              {pane === "color" && <ColorPane fix={tool} />}
              {pane === "notes" && (
                <>
                  <RoomNotes
                    notes={listed}
                    drafts={mine}
                    active={note}
                    head={
                      draft && (
                        <div className="flex items-center gap-1 border-b border-line-soft py-2 pr-3 pl-5 text-[13px]">
                          <b className="mr-1">{`V${draft.n}`}</b>
                          <span className={draft.ok ? "font-semibold text-brand-600" : "text-danger"}>{statusOf(draft)}</span>
                          <Quiet className="ml-auto" onClick={() => setBox("log")}>
                            버전 기록
                          </Quiet>
                        </div>
                      )
                    }
                    onActive={(n) => {
                      // 앞 시안에 남긴 요청이면 그 자리가 보이게 전후를 나란히, 더 앞이면 그 시안으로
                      if (draft && n.draft !== draft.id && !(two && n.draft === parent.id)) go(n.draft === parent?.id ? { at: "compare", draft: draft.id } : { at: "draft", draft: n.draft });
                      setNote(n.id);
                      setPins(true);
                    }}
                    onDone={(one, done) => setNotes((all) => all.map((n) => (n.id === one ? { ...n, done: done ? new Date().toISOString() : undefined } : n)))}
                    onGone={(one) => setNotes((all) => all.filter((n) => n.id !== one))}
                  />
                  <div className="shrink-0 border-t border-line-soft px-5 pt-3.5 pb-4">
                    <RoomWrite input={input} off={!draft} placing={placing} placed={spot !== null} onPlacing={startPlacing} onSave={save} />
                    {again && (
                      <Act className="mt-3 h-11 w-full text-[14px]" disabled={!canFix} onClick={fix}>
                        {`요청 ${open.length}건으로 새 시안 만들기${cost(room?.cost.fix)}`}
                      </Act>
                    )}
                    {why && <p className="mt-2 text-center text-xs text-muted">{why}</p>}
                  </div>
                </>
              )}
            </>
          )}
          {pane === "info" && (
            <div className="shrink-0 px-6 pt-3 pb-6">
              {main ? (
                <Act className="h-12 w-full text-[15px]" busy={main.busy} disabled={!main.go} onClick={main.go}>
                  {main.label}
                </Act>
              ) : (
                <Line className="h-12 w-full text-[15px]" disabled={!room?.more} title={room?.more ? undefined : connected === false ? "로그인 필요" : "만들 수 있는 시안 없음"} onClick={() => run({ do: "more" })}>
                  <Mark name="refresh" className="h-[18px] w-[18px]" />
                  {`다른 시안 생성${cost(room?.cost.more)}`}
                </Line>
              )}
              {phase === "failed" && room?.why && (
                <p role="alert" className="mt-2 text-center text-xs text-danger">
                  {room.why}
                </p>
              )}
            </div>
          )}
        </aside>
        {files && (
          <aside aria-label="작업 파일" className="absolute inset-y-0 left-0 z-30 w-[290px] overflow-y-auto border-r border-line-soft bg-surface shadow-[8px_4px_20px_#00000022]">
            <Tool label="작업 파일 닫기" className="absolute top-3.5 right-3" onClick={() => setFiles(false)}>
              <Icon name="x" className="h-4 w-4" />
            </Tool>
            <RoomFiles project={id} view={view} drafts={mine} sources={sources} others={others} facts={facts} order={order} lost={lost.n} full={sources.length >= MAX_SOURCES} onAgain={lost.again} onView={go} onOpen={onOpen} onGet={onGet} onFacts={() => setBox("facts")} />
          </aside>
        )}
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
