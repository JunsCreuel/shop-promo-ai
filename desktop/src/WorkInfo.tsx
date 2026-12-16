import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Notice } from "@/components/ui/Notice";
import { GOALS, missingOf } from "@/lib/reels/brief";
import { BriefPanel } from "./BriefPanel";
import { TextButton, Title, clock, day } from "./fields";
import { CHANNELS, changeBrief, firstWords, type ChannelId, type Project } from "./project";
import { SaveMark } from "./TopBar";
import type { SiteDesign, SiteWant } from "./studio";
import type { Work } from "./useProject";

function reelState(p: Project): { text: string; act: string } {
  const last = p.versions[p.versions.length - 1];
  if (!p.sources.length) return { text: "자료 없음", act: "자료 넣기" };
  if (!p.plans.length && !p.edit) return { text: `자료 ${p.sources.length}개`, act: "편집안 만들기" };
  if (!p.edit) return { text: `편집안 ${p.plans.length}개`, act: "편집안 보기" };
  if (!last) return { text: "다듬는 중", act: "이어서 편집" };
  if (!last.ok) return { text: `${last.n}차 시안 · 확인 전`, act: "이어서 편집" };
  return { text: `${last.n}차 시안 확정${p.factsAt > last.ok ? " · 확정 뒤 정보 변경" : ""}`, act: "열기" };
}
const channelOf = (d: SiteDesign): ChannelId => (d.mode === "cards" || d.mode === "blog" ? d.mode : "poster");

type InfoProps = { work: Work; active: boolean; connected: boolean | null; /** 저장 창 열기 */ onFix: () => void; onList: () => void; onReels: (ask?: string) => void; onSite: (want: SiteWant) => void };

/** 홍보 건 하나: 홍보 정보 · 수정 요청 · 채널마다 어디까지 했는지 */
export function WorkInfo({ work, active, connected, onFix, onList, onReels, onSite }: InfoProps) {
  const { project, change, stamp, saved } = work;
  const [designs, setDesigns] = useState<SiteDesign[] | null>(null);
  const [read, setRead] = useState<"reading" | "ok" | "failed">("reading");
  const { id, brief, channels, asks } = project;
  const load = useCallback(
    () =>
      window.studio.designs(id).then(
        (rows) => {
          setDesigns(rows);
          setRead(rows ? "ok" : "failed");
        },
        () => setRead("failed"),
      ),
    [id],
  );
  useEffect(() => {
    if (active && connected) void load();
  }, [active, connected, load]);

  const open = asks.filter((a) => !a.done);
  const missing = missingOf(brief);
  const rest = (Object.keys(CHANNELS) as ChannelId[]).filter((c) => !channels.includes(c));
  const start = (c: Exclude<ChannelId, "reels">) => onSite({ key: `${c}-${crypto.randomUUID()}`, page: c, work: id, first: firstWords(brief, c) });
  const reel = reelState(project);

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-16 shrink-0 items-center gap-2 border-b border-line-soft px-4">
        <Button variant="ghost" size="sm" aria-label="작업 목록" onClick={onList}>
          <Icon name="chevronLeft" />
        </Button>
        <input aria-label="작업 이름" value={project.name} maxLength={60} onChange={(e) => change({ name: e.target.value }, "name")} className="h-10 w-80 min-w-0 rounded-btn px-2 text-base font-bold hover:bg-subtle focus:bg-subtle focus:outline-none" />
        <SaveMark saved={saved} onFix={onFix} />
      </header>
      <div className="flex min-h-0 flex-1">
        <aside aria-label={GOALS[brief.goal].info} className="w-80 shrink-0 overflow-y-auto border-r border-line-soft pt-5">
          <div className="px-5">
            <Title>{GOALS[brief.goal].info}</Title>
          </div>
          <div className="p-5">
            <BriefPanel brief={brief} onBrief={(part, key) => change((p) => changeBrief(p, part), key)} />
          </div>
        </aside>
        <div className="min-w-0 flex-1 space-y-8 overflow-y-auto p-8">
          {missing.length > 0 && (
            <Notice tone="danger">
              <ul className="space-y-1">
                {missing.map((m) => (
                  <li key={m.key} className="flex items-center gap-2">
                    빠진 정보: {m.label}
                    <TextButton onClick={() => document.getElementById(`brief-${m.key}`)?.focus()}>적기</TextButton>
                  </li>
                ))}
              </ul>
            </Notice>
          )}
          {open.length > 0 && (
            <section className="space-y-3">
              <Title>수정 요청 {open.length}건</Title>
              <ul className="divide-y divide-line-soft rounded-card border border-line-soft">
                {open.map((a) => (
                  <li key={a.id} className="flex items-center gap-4 px-5 py-3">
                    <span className="w-36 shrink-0 text-sm text-muted tabular-nums">
                      릴스 {a.version}차 · {a.at === null ? "영상 전체" : clock(a.at)}
                    </span>
                    <p className="min-w-0 flex-1 text-base">{a.text}</p>
                    <Button variant="secondary" size="sm" onClick={() => onReels(a.id)}>
                      {a.at === null ? "편집 열기" : "장면 열기"}
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="space-y-3">
            <Title>채널</Title>
            <ul className="space-y-4">
              {channels.map((c) =>
                c === "reels" ? (
                  <Row key={c} name={CHANNELS.reels} state={reel.text} act={<Button onClick={() => onReels()}>{reel.act}</Button>} />
                ) : (
                  <SiteRow
                    key={c}
                    channel={c}
                    project={project}
                    connected={connected}
                    read={read}
                    designs={(designs ?? []).filter((d) => channelOf(d) === c)}
                    onReload={() => {
                      setRead("reading");
                      void load();
                    }}
                    onNew={() => start(c)}
                    onOpen={(d) => onSite({ key: `design-${d.id}`, page: c, work: id, design: d.id })}
                    onChecked={(d) => stamp((p) => ({ ...p, checked: { ...p.checked, [d.id]: new Date().toISOString() } }))}
                    onDrop={() => change((p) => ({ ...p, channels: p.channels.filter((x) => x !== c) }))}
                  />
                ),
              )}
            </ul>
          </section>
          {rest.length > 0 && (
            <section className="space-y-3">
              <Title>채널 추가</Title>
              <div className="flex gap-2">
                {rest.map((c) => (
                  <Button key={c} variant="secondary" size="sm" onClick={() => change((p) => ({ ...p, channels: [...p.channels, c] }))}>
                    <Icon name="plus" className="h-4 w-4" />
                    {CHANNELS[c]}
                  </Button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ name, state, act, children }: { name: string; state: string; act: ReactNode; children?: ReactNode }) {
  return (
    <li className="rounded-card border border-line-soft p-5">
      <div className="flex items-center gap-4">
        <h3 className="w-24 shrink-0 text-base font-bold">{name}</h3>
        <p className="min-w-0 flex-1 text-sm text-body">{state}</p>
        {act}
      </div>
      {children}
    </li>
  );
}

type SiteRowProps = { channel: Exclude<ChannelId, "reels">; project: Project; connected: boolean | null; read: "reading" | "ok" | "failed"; designs: readonly SiteDesign[]; onReload: () => void; onNew: () => void; onOpen: (d: SiteDesign) => void; onChecked: (d: SiteDesign) => void; onDrop: () => void };

function SiteRow({ channel, project, connected, read, designs, onReload, onNew, onOpen, onChecked, onDrop }: SiteRowProps) {
  const name = CHANNELS[channel];
  // 만든 뒤에 가격 · 기한 · 예약 방법이 바뀐 디자인
  const old = (d: SiteDesign) => project.factsAt > d.updatedAt && project.factsAt > (project.checked[d.id] ?? "");
  const ready = Boolean(project.brief.shop.trim() && project.brief.product.trim());
  if (connected === null) return <Row name={name} state="로그인 확인 중" act={null} />;
  if (!connected)
    return (
      <Row
        name={name}
        state="로그인 전"
        act={
          <Button variant="secondary" onClick={() => void window.studio.login()}>
            로그인
          </Button>
        }
      />
    );
  if (read === "failed")
    return (
      <Row
        name={name}
        state="만든 디자인을 불러오지 못했어요"
        act={
          <Button variant="secondary" onClick={onReload}>
            다시 불러오기
          </Button>
        }
      />
    );
  const stale = designs.filter(old).length;
  return (
    <Row
      name={name}
      state={read === "reading" && !designs.length ? "불러오는 중" : designs.length ? `${designs.length}개${stale ? ` · 바뀐 정보 확인 ${stale}개` : ""}` : "만든 디자인 없음"}
      act={
        <>
          {!designs.length && <TextButton onClick={onDrop}>채널 빼기</TextButton>}
          <Button variant="secondary" disabled={!ready} title={ready ? undefined : "가게 이름 · 상품명 필요"} onClick={onNew}>
            {designs.length ? "새로 만들기" : "만들기"}
          </Button>
        </>
      }
    >
      {designs.length > 0 && (
        <ul className="mt-4 divide-y divide-line-soft border-t border-line-soft">
          {designs.map((d) => (
            <li key={d.id} className="flex items-center gap-4 pt-3 pb-3 last:pb-0">
              <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-print bg-subtle">{d.thumb && <img src={d.thumb} alt="" className="max-h-full max-w-full object-contain" />}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base font-semibold">{d.title || name}</span>
                <span className="block text-sm text-muted">{day(d.updatedAt)}</span>
              </span>
              {old(d) && (
                <>
                  <span className="text-sm text-danger">바뀐 정보 확인 필요</span>
                  <TextButton onClick={() => onChecked(d)}>확인함</TextButton>
                </>
              )}
              <Button variant="secondary" size="sm" onClick={() => onOpen(d)}>
                열기
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Row>
  );
}
