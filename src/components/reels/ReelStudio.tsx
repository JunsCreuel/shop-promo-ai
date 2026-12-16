"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { medicalAdNote, medicalAdWords, MEDICAL_REVIEW_NOTE } from "@/components/auto-banner/medicalAd";
import { Button } from "@/components/ui/Button";
import { CloseMark } from "@/components/ui/CloseMark";
import { CopyButton } from "@/components/ui/CopyButton";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { HOOK_FRAMES, INFO_LABEL, REEL_INDUSTRIES, REEL_INDUSTRY_IDS, REEL_KINDS, industryRule, type InfoKey, type ReelIndustry, type ReelKind } from "@/lib/reels/refs";
import { templateEdit } from "@/lib/reels/edit";
import { draftPlan, plain, type ReelOrder, type ReelPlan } from "@/lib/reels/plan";
import { cn } from "@/lib/utils/cn";
import { readClip, type Clip } from "./clips";
import { ACCENTS, type Accent } from "./drawReel";
import { ReelPreview } from "./ReelPreview";

const MAX_CLIPS = 10;

/** 관리자: 사진 · 영상 + 알릴 내용 → 릴스 영상(MP4)과 인스타 글. 기준 = lib/reels/refs.ts */
export function ReelStudio() {
  const [industry, setIndustry] = useState<ReelIndustry>("cafe");
  const [kind, setKind] = useState<ReelKind>("process");
  const [shop, setShop] = useState("");
  const [notice, setNotice] = useState("");
  const [info, setInfo] = useState<Partial<Record<InfoKey, string>>>({});
  const [clips, setClips] = useState<Clip[]>([]);
  const [title, setTitle] = useState("");
  const [ending, setEnding] = useState("");
  const [post, setPost] = useState("");
  const [accent, setAccent] = useState<Accent>("yellow");
  const [writing, setWriting] = useState(false);
  const [note, setNote] = useState<{ bad: boolean; text: string } | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  const rule = industryRule(industry);
  const ready = Boolean(shop.trim() && notice.trim() && clips.length);
  const plan = useMemo<ReelPlan>(() => ({ kind, title, ending, post, scenes: clips.map(({ label, caption, seconds }) => ({ label, caption, seconds })) }), [kind, title, ending, post, clips]);
  const media = useMemo(() => new Map(clips.map((c) => [c.id, c.media])), [clips]);
  const cut = useMemo(() => templateEdit(plan, shop.trim(), clips.map((c) => ({ id: c.id, from: 0 }))), [plan, shop, clips]);
  const banned = rule.medical ? medicalAdWords(plain([title, ending, post, ...clips.flatMap((c) => [c.label, c.caption])].join("\n"))) : [];

  const open = useRef<Clip[]>([]);
  useEffect(() => void (open.current = clips), [clips]);
  useEffect(() => () => open.current.forEach((c) => URL.revokeObjectURL(c.url)), []);

  const edit = (id: string, part: Partial<Clip>) => setClips((all) => all.map((c) => (c.id === id ? { ...c, ...part } : c)));
  const move = (i: number, by: number) =>
    setClips((all) => {
      const next = [...all];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      return next;
    });
  const drop = (c: Clip) => {
    URL.revokeObjectURL(c.url);
    setClips((all) => all.filter((x) => x.id !== c.id));
  };

  async function add(files: File[]) {
    setNote(null);
    const read = await Promise.all(files.slice(0, MAX_CLIPS - clips.length).map(readClip));
    const failed = files.filter((_, i) => read[i] === null).map((f) => f.name);
    setClips((all) => [...all, ...read.filter((c) => c !== null)].slice(0, MAX_CLIPS));
    if (failed.length) setNote({ bad: true, text: `이 브라우저에서 열 수 없는 파일이에요: ${failed.join(", ")}` });
  }

  function fill(next: ReelPlan) {
    setTitle(next.title);
    setEnding(next.ending);
    setPost(next.post);
    setClips((all) => all.map((c, i) => (next.scenes[i] ? { ...c, ...next.scenes[i] } : c)));
  }

  const order = (): ReelOrder => ({ industry, kind, shop: shop.trim(), notice: notice.trim(), info, shots: clips.map((c) => c.shot) });

  async function write() {
    setWriting(true);
    setNote(null);
    const res = await fetch("/api/admin/reels/plan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(order()) }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as { plan?: ReelPlan; cost?: { won: number }; message?: string } | null;
    setWriting(false);
    if (res?.ok && body?.plan) {
      fill(body.plan);
      if (body.cost) setNote({ bad: false, text: `글 원가 ${body.cost.won}원` });
    } else setNote({ bad: true, text: body?.message ?? "글을 쓰지 못했어요. 다시 눌러 주세요." });
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <div className="min-w-0 space-y-10">
        <Group title="가게와 알릴 내용">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="업종" htmlFor="reel-industry">
              <Select
                id="reel-industry"
                value={industry}
                onChange={(e) => {
                  const next = e.target.value as ReelIndustry;
                  setIndustry(next);
                  setKind(industryRule(next).kinds[0]);
                }}
                options={REEL_INDUSTRY_IDS.map((id) => ({ value: id, label: REEL_INDUSTRIES[id].label }))}
              />
            </FormField>
            <FormField label="가게 이름" htmlFor="reel-shop">
              <Input id="reel-shop" value={shop} maxLength={40} onChange={(e) => setShop(e.target.value)} />
            </FormField>
          </div>
          <FormField label="알릴 내용" htmlFor="reel-notice">
            <Textarea id="reel-notice" rows={4} value={notice} maxLength={2000} onChange={(e) => setNotice(e.target.value)} placeholder={"딸기 생크림 케이크 예약\n1호 32,000원, 12월 20일까지 예약"} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            {rule.info.map((k) => (
              <FormField key={k} label={INFO_LABEL[k]} htmlFor={`reel-${k}`}>
                <Input id={`reel-${k}`} value={info[k] ?? ""} maxLength={120} onChange={(e) => setInfo((all) => ({ ...all, [k]: e.target.value }))} />
              </FormField>
            ))}
          </div>
        </Group>

        <Group title="영상 틀">
          <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="영상 틀">
            {rule.kinds.map((id) => {
              const k = REEL_KINDS[id];
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={kind === id}
                  onClick={() => setKind(id)}
                  className={cn("press flex flex-col items-start rounded-card border p-4 text-left", kind === id ? "border-brand-500 ring-2 ring-brand-100" : "border-line hover:bg-subtle")}
                >
                  <span className="block text-base font-bold text-ink">{k.label}</span>
                  <span className="mt-1 block text-sm text-body">{k.shape}</span>
                  <span className="mt-2 block text-sm text-muted tabular-nums">
                    {k.seconds[0]}~{k.seconds[1]}초 · 장면 {k.scenes[0]}~{k.scenes[1]}개 · 레퍼런스 {k.refs}건
                  </span>
                </button>
              );
            })}
          </div>
        </Group>

        <Group title="사진 · 영상" aside={`${clips.length}/${MAX_CLIPS}`}>
          <ol className="space-y-3">
            {clips.map((c, i) => (
              <li key={c.id} className="flex gap-4 rounded-card border border-line-soft p-4">
                <div className="shrink-0 space-y-1 text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element -- 올린 파일 미리 보기 */}
                  <img src={c.thumb} alt={`장면 ${i + 1}`} className="h-32 w-[72px] rounded-print object-cover" />
                  <div className="flex">
                    <ArrowButton label={`장면 ${i + 1} 앞으로`} disabled={i === 0} onClick={() => move(i, -1)} sign="↑" />
                    <ArrowButton label={`장면 ${i + 1} 뒤로`} disabled={i === clips.length - 1} onClick={() => move(i, 1)} sign="↓" />
                  </div>
                </div>
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-base font-bold text-ink">장면 {i + 1}</p>
                    <button type="button" aria-label={`장면 ${i + 1} 빼기`} onClick={() => drop(c)} className="press -m-2 p-2 text-ink">
                      <CloseMark size={26} />
                    </button>
                  </div>
                  <Input aria-label={`장면 ${i + 1}에 찍힌 것`} placeholder="찍힌 것 (예: 딸기를 올리는 손)" value={c.shot} maxLength={80} onChange={(e) => edit(c.id, { shot: e.target.value })} />
                  {kind === "compare" && <Input aria-label={`장면 ${i + 1} 이름표`} placeholder="이름표 (예: 1일차)" value={c.label} maxLength={14} onChange={(e) => edit(c.id, { label: e.target.value })} />}
                  <Input aria-label={`장면 ${i + 1} 자막`} placeholder="자막" value={c.caption} maxLength={40} onChange={(e) => edit(c.id, { caption: e.target.value })} />
                  <div className="flex flex-wrap gap-4">
                    <Seconds label="길이" value={c.seconds} min={1} max={15} onChange={(seconds) => edit(c.id, { seconds })} />
                    {c.media.kind === "video" && <Seconds label="시작" value={c.media.at} min={0} max={Math.max(0, Math.floor(c.media.length * 2 - 1) / 2)} onChange={(at) => c.media.kind === "video" && edit(c.id, { media: { ...c.media, at } })} />}
                  </div>
                </div>
              </li>
            ))}
          </ol>
          <input
            ref={picker}
            type="file"
            accept="image/*,video/*"
            multiple
            className="hidden"
            aria-label="사진 · 영상 파일"
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = "";
              void add(files);
            }}
          />
          <Button variant="secondary" disabled={clips.length >= MAX_CLIPS} onClick={() => picker.current?.click()}>
            사진 · 영상 올리기
          </Button>
        </Group>

        <Group title="화면 글">
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={!ready || writing} loading={writing} onClick={() => void write()}>
              글 자동으로 쓰기
            </Button>
            <Button variant="ghost" disabled={!ready || writing} onClick={() => fill(draftPlan(order()))}>
              적은 내용으로 채우기
            </Button>
          </div>
          {note && (note.bad ? <Notice tone="danger">{note.text}</Notice> : <p className="text-sm text-muted tabular-nums">{note.text}</p>)}
          <FormField label="고정 제목" htmlFor="reel-title" aside="*낱말* = 강조 색">
            <Input id="reel-title" value={title} maxLength={40} onChange={(e) => setTitle(e.target.value)} />
          </FormField>
          <details className="rounded-btn border border-line px-4 py-3">
            <summary className="cursor-pointer text-sm font-semibold text-body">제목 틀 {HOOK_FRAMES[kind].length}개</summary>
            <ul className="mt-2">
              {HOOK_FRAMES[kind].map((f) => (
                <li key={f}>
                  <button type="button" onClick={() => setTitle(f)} className="press min-h-11 w-full rounded-btn px-2 text-left text-base text-ink hover:bg-subtle">
                    {f}
                  </button>
                </li>
              ))}
            </ul>
          </details>
          <FormField label="끝 장면 한 줄" htmlFor="reel-ending">
            <Input id="reel-ending" value={ending} maxLength={40} onChange={(e) => setEnding(e.target.value)} />
          </FormField>
          <div className="space-y-1.5">
            <p className="text-base font-semibold text-ink">강조 색</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="강조 색">
              {(Object.keys(ACCENTS) as Accent[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={accent === id}
                  onClick={() => setAccent(id)}
                  className={cn("press inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold", accent === id ? "border-brand-500 bg-brand-50 text-ink" : "border-line text-body")}
                >
                  <span aria-hidden className="h-4 w-4 rounded-full border border-line" style={{ background: ACCENTS[id].color }} />
                  {ACCENTS[id].label}
                </button>
              ))}
            </div>
          </div>
        </Group>

        <Group title="인스타 글" aside={`${post.length}자 · 레퍼런스 ${rule.chars}자`}>
          <Textarea aria-label="인스타 글" rows={10} value={post} maxLength={2200} onChange={(e) => setPost(e.target.value)} />
          <CopyButton text={post} label="글 복사" />
        </Group>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-24">
        {banned.length > 0 && <Notice tone="danger">{medicalAdNote(banned)}</Notice>}
        <ReelPreview edit={cut} media={media} shop={shop.trim()} accent={accent} blocked={!title.trim() || !shop.trim() || /\[[^\]]+\]/.test(title) || banned.length > 0} />
        {rule.medical && <p className="text-sm text-muted">{MEDICAL_REVIEW_NOTE}</p>}
      </aside>
    </div>
  );
}

function Group({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-lg font-bold text-ink">{title}</h2>
        {aside && <span className="text-sm text-muted tabular-nums">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

function ArrowButton({ label, sign, disabled, onClick }: { label: string; sign: string; disabled: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="press h-11 w-9 rounded-btn text-base text-ink hover:bg-subtle disabled:text-line">
      {sign}
    </button>
  );
}

function Seconds({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm whitespace-nowrap text-muted">
      {label}
      <Input type="number" inputMode="decimal" min={min} max={max} step={0.5} value={value} onChange={(e) => onChange(Math.min(max, Math.max(min, Number(e.target.value) || min)))} className="w-20 tabular-nums" />초
    </label>
  );
}
