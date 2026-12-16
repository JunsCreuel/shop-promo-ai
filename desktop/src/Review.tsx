import { useState } from "react";
import { ACCENTS, type Accent } from "@/components/reels/drawReel";
import { CopyButton } from "@/components/ui/CopyButton";
import { FormField } from "@/components/ui/FormField";
import { Icon } from "@/components/ui/Icon";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { factsOf, type Brief } from "@/lib/reels/brief";
import { cutAt, type Cut } from "@/lib/reels/edit";
import { industryRule } from "@/lib/reels/refs";
import { cn } from "@/lib/utils/cn";
import { IconButton, Panel, Plain } from "./controls";
import { Slide, clock, day } from "./fields";
import { type Ask, type Music, type Project, type Version } from "./project";
import type { News } from "./useNews";
import { useFrames, type Frames } from "./frames";
import { Pic } from "./Pic";

/** 올리기 전에 맞춰 볼 것 하나와 그 자리에서 할 일 */
export type Check = { key: string; text: string; acts: { label: string; onClick: () => void }[] };

type ReviewProps = {
  project: Project;
  frames: Frames;
  checks: readonly Check[];
  /** 보고 있는 시안 (null = 지금 편집) */
  viewing: number | null;
  /** 지금 화면이 그 시안과 같은 모습인지 */
  same: (n: number) => boolean;
  time: number;
  changed: readonly string[];
  /** 지금 편집을 시안으로 남기면 몇 차인지 */
  turn: number;
  news: News;
  /** 지금 편집의 사장님 검토 링크 만들기 (아직 만들 수 없으면 없음) */
  onShare?: () => void;
  onView: (n: number | null) => void;
  onBack: (v: Version) => void;
  onOk: (n: number, ok: boolean) => void;
  onAdd: (version: number, at: number | null, text: string) => void;
  onAsk: (id: string, part: Partial<Ask> | null) => void;
  onGo: (a: Ask) => void;
  onClose: () => void;
};

/** 받은 수정 요청과 저장한 시안. 요청을 누르면 그 장면이 열린다 */
export function ReviewTool({ project, frames, checks, viewing, same, time, changed, turn, news, onShare, onView, onBack, onOk, onAdd, onAsk, onGo, onClose }: ReviewProps) {
  const { versions, asks } = project;
  const [text, setText] = useState("");
  const [whole, setWhole] = useState(false);
  const last = versions[versions.length - 1];
  // 요청은 지금 보이는 화면과 같은 시안에 단다. 같은 것이 없으면 마지막 시안 전체에
  const on = versions.find((v) => (viewing === null ? same(v.n) : v.n === viewing)) ?? last;
  const timed = on !== undefined && same(on.n);
  const at = whole || !timed ? null : Math.round(time * 10) / 10;
  const pic = (a: Ask) => {
    const then = versions.find((v) => v.n === a.version)?.edit;
    const cut = project.edit?.cuts.find((c) => c.id === a.cut) ?? (then && a.at !== null ? then.cuts[cutAt(then, a.at).index] : then?.cuts[0]);
    return cut ?? null;
  };
  const spotOf = (c: Cut) => ({ source: c.source, at: c.from + c.seconds / 2 });
  const get = useFrames(frames, [...asks.map(pic), ...versions.map((v) => v.edit.cuts[0] ?? null)].flatMap((c) => (c ? [spotOf(c)] : [])));
  const picture = (c: Cut | null | undefined) => c && <Pic project={project.id} source={project.sources.find((s) => s.id === c.source)} view={c.frame} frame={get(spotOf(c))} className="w-full" />;
  const open = asks.filter((a) => !a.done);
  const past = asks.filter((a) => a.done);
  const row = (a: Ask) => (
    <li key={a.id} className="flex gap-3 py-2">
      <button type="button" aria-label={`${a.text} 장면 열기`} onClick={() => onGo(a)} className="press h-20 w-12 shrink-0 overflow-hidden rounded-print bg-ink">
        {picture(pic(a))}
      </button>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted tabular-nums">
          {a.from === "shop" && <b className="font-semibold text-ink">사장님 · </b>}
          {a.version}차 · {a.at === null ? "영상 전체" : clock(a.at)}
        </p>
        <p className={cn("text-base break-words", a.done && "text-muted line-through")}>{a.text}</p>
        <div className="-ml-3 flex">
          <Plain onClick={() => onAsk(a.id, { done: !a.done })}>{a.done ? "다시 열기" : "반영 완료"}</Plain>
          {a.from !== "shop" && (
            <IconButton label="요청 삭제" className="text-muted" onClick={() => onAsk(a.id, null)}>
              <Icon name="trash" className="h-4 w-4" />
            </IconButton>
          )}
        </div>
      </div>
    </li>
  );
  return (
    <Panel title="검토" onClose={onClose}>
      {checks.length > 0 && (
        <ul aria-label="올리기 전 확인" className="divide-y divide-line-soft rounded-btn bg-subtle px-4 py-1">
          {checks.map((c) => (
            <li key={c.key} className="py-2 text-sm">
              <p className="break-keep">{c.text}</p>
              <div className="-ml-3 flex flex-wrap">
                {c.acts.map((o) => (
                  <Plain key={o.label} className="h-9!" onClick={o.onClick}>
                    {o.label}
                  </Plain>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
      {!versions.some((v) => v.n === turn && v.link) && (
        <Plain className="h-11! w-full border border-ink" disabled={!onShare} onClick={onShare}>
          <Icon name="external" className="h-4 w-4" />
          {turn}차 사장님 검토 링크 만들기
        </Plain>
      )}
      {news.linked && news.checked && (
        <p role="status" className={cn("text-xs", news.checked.ok ? "text-muted" : "text-danger")}>
          {news.checked.ok ? `사장님 답 확인 ${day(news.checked.at)}` : "사장님 답을 불러오지 못했어요. 로그인과 인터넷 연결을 확인해 주세요."}
        </p>
      )}
      {open.length > 0 && <ul aria-label="수정 요청">{open.map(row)}</ul>}
      {on ? (
        <div className="space-y-2">
          <div className="flex gap-1.5" role="radiogroup" aria-label="요청 자리">
            {([false, true] as const).map((w) => (
              <button key={String(w)} type="button" role="radio" aria-checked={w === (at === null)} disabled={!w && !timed} onClick={() => setWhole(w)} className={cn("press h-9 rounded-full px-3 text-sm font-semibold tabular-nums disabled:text-faint", w === (at === null) ? "bg-ink text-white" : "border border-line")}>
                {w ? "영상 전체" : `${clock(time)} 장면`}
              </button>
            ))}
          </div>
          <Textarea aria-label="받은 수정 요청" placeholder="받은 수정 요청" rows={2} value={text} maxLength={400} onChange={(e) => setText(e.target.value)} />
          <Plain
            className="border border-line"
            disabled={!text.trim()}
            onClick={() => {
              onAdd(on.n, at, text.trim());
              setText("");
            }}
          >
            {on.n}차 시안에 요청 추가
          </Plain>
        </div>
      ) : (
        <p className="text-sm text-muted">저장한 시안 없음</p>
      )}
      {versions.length > 0 && (
        <ul aria-label="저장한 시안" className="divide-y divide-line-soft border-t border-line-soft">
          {[...versions].reverse().map((v) => {
            const cut = v.edit.cuts[0];
            return (
              <li key={v.n} className="flex gap-3 py-3">
                <button type="button" aria-label={viewing === v.n ? "지금 편집 보기" : `${v.n}차 시안 보기`} aria-pressed={viewing === v.n} onClick={() => onView(viewing === v.n ? null : v.n)} className={cn("press h-20 w-12 shrink-0 overflow-hidden rounded-print bg-ink", viewing === v.n && "ring-3 ring-brand-500")}>
                  {picture(cut)}
                </button>
                <div className="min-w-0 flex-1">
                  <p className="text-base font-bold">
                    {v.n}차 시안 {v.ok && <span className="text-sm font-semibold text-body">{v.okBy === "shop" ? "사장님 확정" : "확정"}{v === last && !same(v.n) ? " · 확정 뒤 바뀜" : ""}</span>}
                  </p>
                  <p className="text-xs text-muted">{day(v.at)}</p>
                  {v === last && changed.length > 0 && <p className="mt-1 text-xs break-keep text-body">이전 시안과 다른 점: {changed.join(", ")}</p>}
                  {v.link && !v.ok && <p className="text-xs text-body">{asks.some((a) => a.version === v.n && a.from === "shop") ? "사장님 수정 요청 받음" : "사장님 답 없음"}</p>}
                  {v.okBy === "shop" && v.ok && <p className="text-xs text-body">{day(v.ok)}</p>}
                  {v.link && <CopyButton className="mt-1" text={v.link} label={`${v.n}차 링크 복사`} copiedLabel="링크 복사됨" />}
                  <div className="-ml-3 flex flex-wrap">
                    {v.okBy !== "shop" && <Plain onClick={() => onOk(v.n, !v.ok)}>{v.ok ? "확정 취소" : `${v.n}차 확정`}</Plain>}
                    {!same(v.n) && <Plain onClick={() => onBack(v)}>{v.n}차로 되돌리기</Plain>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {past.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm text-muted">반영한 요청 {past.length}건</summary>
          <ul>{past.map(row)}</ul>
        </details>
      )}
    </Panel>
  );
}

export function MusicTool({ held, music, kept, onVolume, onUnder, onSnap, onDrop, onClose }: { /** 음악 줄을 잠금 */ held: boolean; music: Music; /** 촬영 소리가 남은 장면이 있는지 */ kept: boolean; onVolume: (v: number) => void; onUnder: (on: boolean) => void; onSnap: () => void; onDrop: () => void; onClose: () => void }) {
  return (
    <Panel title="음악" sub={kept ? "촬영 소리와 함께" : undefined} onClose={onClose}>
      <p className="text-base font-semibold break-all">{music.name}</p>
      {held && <p className="text-sm font-semibold">음악 줄 잠금, 해제 후 변경 가능</p>}
      <fieldset disabled={held} className="space-y-4 disabled:opacity-50">
      <Slide label="음악 크기" step={0.05} value={music.volume} show={`${Math.round(music.volume * 100)}%`} onChange={onVolume} />
      {kept && (
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={Boolean(music.under)} onChange={(e) => onUnder(e.target.checked)} className="h-4 w-4 accent-ink" />
          촬영 소리가 나는 장면에서 음악 작게
        </label>
      )}
      <div className="-ml-3 flex flex-col items-start">
        <Plain onClick={() => onVolume(music.volume ? 0 : 0.6)}>{music.volume ? "음악 끄기" : "음악 켜기"}</Plain>
        <Plain disabled={!music.beats.length} onClick={onSnap}>
          장면 전환을 박자에 맞추기
        </Plain>
        <Plain className="text-danger" onClick={onDrop}>
          음악 삭제
        </Plain>
      </div>
      </fieldset>
    </Panel>
  );
}

/** 인스타에 올릴 글 */
export function PostTool({ project, brief, odd, note, onAccent, onPost, onClose }: { project: Project; brief: Brief; /** 거래 조건과 다른 값 */ odd: readonly string[]; note?: string; onAccent: (a: Accent) => void; onPost: (post: string) => void; onClose: () => void }) {
  return (
    <Panel title="인스타 글" sub={factsOf(brief).shop || undefined} onClose={onClose}>
      <Textarea aria-label="인스타 글" rows={14} value={project.post} maxLength={2200} onChange={(e) => onPost(e.target.value)} />
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted tabular-nums">
          {project.post.length}자 · 참고 길이 {industryRule(brief.industry).chars}자
        </span>
        <CopyButton text={project.post} label="글 복사" />
      </div>
      {odd.length > 0 && (
        <p role="status" className="text-sm text-danger">
          거래 조건과 다른 값: {odd.join(", ")}
        </p>
      )}
      <FormField label="자막 강조 색" htmlFor="accent">
        <Select id="accent" value={project.accent} onChange={(e) => onAccent(e.target.value as Accent)} options={(Object.keys(ACCENTS) as Accent[]).map((id) => ({ value: id, label: ACCENTS[id].label }))} />
      </FormField>
      {note && <p className="text-sm text-muted">{note}</p>}
    </Panel>
  );
}
