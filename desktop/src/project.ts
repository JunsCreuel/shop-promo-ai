import type { Accent } from "@/components/reels/drawReel";
import type { SoundPart } from "@/components/reels/mixSound";
import type { Poster } from "@/lib/poster/poster";
import { GOALS, briefPost, emptyBrief, factsOf, priceLines, type Brief } from "@/lib/reels/brief";
import { editSeconds, type Cut, type EditPlan } from "@/lib/reels/edit";
import type { Shape } from "@/lib/reels/habit";
import { heardIn } from "@/lib/reels/lanes";
import { refit, refreshWords } from "@/lib/reels/planEdits";
import { plainCut, type Source } from "@/lib/reels/source";
import type { ReviewNews } from "@/lib/reviews/review";
import type { Draft, Note, Order } from "./roomDrafts";
import type { ProjectRow } from "./studio";

export type Music = { file: string; name: string; volume: number; beats: number[]; /** 촬영 소리가 나는 장면에서 작게 */ under?: boolean };
/** 한 홍보 건에서 만드는 것 */
export const CHANNELS = { reels: "릴스", poster: "포스터", cards: "카드뉴스", blog: "블로그" } as const;
export type ChannelId = keyof typeof CHANNELS;
/** 확인받으려고 저장한 시안 하나. 그때 모습 그대로 두고 고치지 않는다 */
export type Version = { n: number; at: string; edit: EditPlan; accent: Accent; music: Music | null; brief: Brief; post: string; /** 확정한 때 */ ok?: string; /** 사장님이 검토 링크에서 직접 확정함 (없으면 담당자가 표시) */ okBy?: "shop"; /** 사장님 검토 링크 */ link?: string };
/** 시안에 달린 수정 요청. at 이 null 이면 영상 전체 */
export type Ask = { id: string; version: number; at: number | null; cut: string | null; text: string; done: boolean; /** 사장님이 검토 링크에서 남김. 원문은 고치거나 지우지 않는다 */ from?: "shop" };
/** [자동으로 만들기] 기록. 올릴 영상으로 처음 저장할 때 자동 초안에서 바뀐 곳 수를 남긴다 */
export type AutoLog = { at: string; /** 분석 원가 (원) */ won: number; /** 이번에 분석한 자료 수 */ looked: number; /** 자동으로 놓은 편집 */ edit: EditPlan; doneAt?: string; changed?: number };
/** 홍보 건 하나 (가게 하나가 여러 건을 가진다) */
export type Project = {
  id: string;
  name: string;
  channels: ChannelId[];
  versions: Version[];
  asks: Ask[];
  /** 가격 · 기한 · 예약 방법을 마지막으로 고친 때 */
  factsAt: string;
  /** 사이트 디자인마다 바뀐 정보를 확인한 때 */
  checked: Record<string, string>;
  cover: string;
  brief: Brief;
  /** 작업 폴더에 복사한 원본 (id = 파일 이름) */
  sources: Source[];
  /** 견줄 두 안 */
  plans: EditPlan[];
  /** 고른 안을 옮겨 와 다듬는 편집 계획 */
  edit: EditPlan | null;
  accent: Accent;
  music: Music | null;
  post: string;
  shape: Shape | null;
  /** 두 안에 꼭 넣을 부분 (담당자가 적은 말) */
  focus: string;
  /** 릴스 목표 길이 (초). 없으면 추천 길이 */
  seconds?: number;
  /** 사진 · 제목 · 기간 · 가격이 따로 있는 포스터 */
  poster: Poster | null;
  /** 사이트 대화로 만들기를 시작한 때. 원본이 없어도 이 작업을 남긴다 */
  chatAt: string;
  /** 사이트가 그린 포스터 시안 */
  drafts: Draft[];
  /** 포스터 시안에 남긴 수정 요청 */
  notes: Note[];
  /** 포스터 대화마다 확인한 의뢰 */
  orders: Order[];
  auto: AutoLog | null;
};

export const MAX_SOURCES = 12;

export const newProject = (): Project => ({ id: crypto.randomUUID(), name: "새 홍보", channels: [], versions: [], asks: [], factsAt: "", checked: {}, cover: "", brief: { ...emptyBrief(), goal: "news" }, sources: [], plans: [], edit: null, accent: "white", music: null, post: "", shape: null, focus: "", poster: null, chatAt: "", drafts: [], notes: [], orders: [], auto: null });
/** 예전에 저장한 작업에 없는 칸을 채운다 */
export const readProject = (p: Partial<Project>): Project => ({ ...newProject(), ...p });
/** 아무것도 하지 않은 새 작업은 파일로 남기지 않는다 */
export const untouched = (p: Project) => !p.sources.length && !p.chatAt && !p.drafts.length && !p.edit && !p.versions.length && !p.poster?.saves.length && !Object.keys(p.poster?.words ?? {}).length && !Object.values({ ...p.brief, goal: "", industry: "", priceLine: "" }).some(Boolean);

/** 이번 홍보에 쓰기로 한 자료 */
export const chosen = (p: Pick<Project, "sources">) => p.sources.filter((s) => !s.off);
/** 릴스나 저장한 시안에서 쓰는 자료는 지우지 않는다. 쓰는 곳의 이름 */
export function usedBy(p: Project, source: string): string {
  const n = p.edit?.cuts.findIndex((c) => c.source === source) ?? -1;
  if (n >= 0) return `릴스 ${n + 1}번째 장면`;
  if (p.edit?.overs?.some((o) => o.source === source)) return "릴스 덮는 화면";
  if (p.edit?.sounds?.some((o) => o.source === source)) return "릴스 소리";
  if (p.poster && Object.values(p.poster.outs).some((o) => o.photo.source === source)) return "포스터 사진";
  const v = p.versions.find((x) => [...x.edit.cuts, ...(x.edit.overs ?? []), ...(x.edit.sounds ?? [])].some((c) => c.source === source));
  return v ? `릴스 ${v.n}차 시안` : "";
}
/** 자료를 고른 차례대로 놓은 초안 (자막 없음) */
export const plainEdit = (sources: readonly Source[]): EditPlan => ({ id: "plain", name: "자료 순서대로", who: "", question: "", why: "", cuts: sources.map(plainCut), unused: [], notes: [] });

/** 전에 쓴 가게와 마지막으로 확인한 정보 */
export type Shop = { name: string; cover: string; about: Pick<Brief, "industry" | "address" | "hours" | "contact"> };
export function knownShops(rows: readonly ProjectRow[]): Shop[] {
  const out = new Map<string, Shop>();
  for (const r of rows) {
    const name = r.shop.trim();
    if (name && !out.has(name)) out.set(name, { name, cover: r.cover, about: r.about });
  }
  return [...out.values()];
}

const factsKey = (b: Brief) => JSON.stringify(factsOf(b));
/** 홍보 정보를 고친다. 영상에 나가는 값이 바뀌었으면 그때를 적는다 */
const withBrief = (p: Project, part: Partial<Brief>): Project => {
  const brief = { ...p.brief, ...part };
  return { ...p, brief, factsAt: factsKey(brief) === factsKey(p.brief) ? p.factsAt : new Date().toISOString() };
};
/** 정보를 고치면 같이 바뀌는 것: 아직 손대지 않은 두 안은 자리까지 다시, 다듬는 안은 있던 자막만 */
export const changeBrief = (p: Project, part: Partial<Brief>): Project => {
  const next = withBrief(p, part);
  return { ...next, plans: p.plans.map((e) => refit(e, next.brief, p.sources)), edit: p.edit && refreshWords(p.edit, next.brief), post: p.post === briefPost(p.brief) ? briefPost(next.brief) : p.post };
};

/** 같은 편집이면 같은 시안 (다시 저장해도 차수가 늘지 않게) */
const looks = (v: Pick<Version, "edit" | "accent" | "music">) => JSON.stringify([v.edit.cuts, v.edit.lines ?? [], v.edit.overs ?? [], v.edit.sounds ?? [], v.accent, v.music]);
export const nextVersion = (p: Project): number => {
  const last = p.versions[p.versions.length - 1];
  if (!last || !p.edit) return 1;
  return looks(last) === looks({ edit: p.edit, accent: p.accent, music: p.music }) ? last.n : last.n + 1;
};
/** 사장님이 링크에서 남긴 답을 더한다. 새로운 것이 없으면 그대로 */
export function withNews(p: Project, news: readonly ReviewNews[]): Project {
  const mine = news.filter((x) => x.work === p.id && p.versions.some((v) => v.n === x.n));
  const asks = mine.flatMap((x) => x.asks.filter((a) => !p.asks.some((b) => b.id === a.id)).map((a): Ask => ({ id: a.id, version: x.n, at: a.at, cut: a.cut, text: a.text, done: false, from: "shop" })));
  const versions = p.versions.map((v): Version => {
    const x = mine.find((one) => one.n === v.n);
    if (!x || (x.okAt ? v.okBy === "shop" && v.ok === x.okAt : v.okBy !== "shop")) return v;
    return { ...v, ok: x.okAt ?? undefined, okBy: x.okAt ? "shop" : undefined };
  });
  return asks.length || versions.some((v, i) => v !== p.versions[i]) ? { ...p, versions, asks: [...p.asks, ...asks] } : p;
}
export const mediaUrl = (project: string, file: string) => `/media/${project}/${file}`;
export const isVideo = (file: string) => /\.(mp4|mov|m4v|webm)$/.test(file);

/** 몇 번째 장면인지 */
export const ordinal = (n: number, all: number) => (n === 0 ? "첫 장면" : n === all - 1 ? "마지막 장면" : `${n + 1}번째 장면`);
export type LastChange = { thumb: string; where: string; what: string };
/** 마지막으로 저장한 것과 지금 사이에서 고친 곳 하나 (저장하지 못했을 때 무엇이 남았는지 보인다) */
export function lastChange(wrote: Project, now: Project): LastChange {
  const sourceOf = (id: string | undefined) => now.sources.find((s) => s.id === id) ?? wrote.sources.find((s) => s.id === id);
  const at = (cut: Cut | undefined, what: string, place = ""): LastChange => {
    const s = sourceOf(cut?.source);
    return { thumb: s?.thumb ?? "", where: [s ? s.shows || s.name : "", place].filter(Boolean).join(" · ") || now.name, what };
  };
  const [a, b] = [wrote.edit?.cuts ?? [], now.edit?.cuts ?? []];
  if (wrote.edit !== now.edit) {
    const gone = a.find((c) => !b.some((x) => x.id === c.id));
    const added = b.findIndex((c) => !a.some((x) => x.id === c.id));
    if (!wrote.edit || wrote.edit.id !== now.edit?.id) return at(b[0], "편집안 선택");
    if (gone && b.length < a.length) return at(gone, "장면 삭제");
    if (added >= 0) return at(b[added], "장면 추가", ordinal(added, b.length));
    for (const [i, c] of b.entries()) {
      const old = a.find((x) => x.id === c.id);
      if (!old || JSON.stringify(old) === JSON.stringify(c)) continue;
      const place = ordinal(i, b.length);
      const what = old.source !== c.source || old.from !== c.from ? "화면 변경" : JSON.stringify(old.texts) !== JSON.stringify(c.texts) ? "자막 변경" : old.seconds !== c.seconds ? "길이 변경" : old.volume !== c.volume ? "소리 변경" : "구도 변경";
      return at(c, `${place} ${what}`, place);
    }
    if (a.some((c, i) => c.id !== b[i]?.id)) return at(b[0], "장면 순서 변경");
    for (const [key, what] of [["lines", "자막 변경"], ["overs", "덮는 화면 변경"], ["sounds", "소리 변경"], ["locks", "줄 잠금 변경"]] as const) if (JSON.stringify(wrote.edit?.[key] ?? []) !== JSON.stringify(now.edit?.[key] ?? [])) return at(b[0], what);
  }
  const rest = (Object.entries({ brief: GOALS[now.brief.goal].info, sources: "자료", plans: "편집안", music: "음악", poster: "포스터", post: "인스타 글", asks: "수정 요청", versions: "시안 기록", notes: "포스터 수정 요청", drafts: "포스터 시안", orders: "의뢰 정보", focus: "강조할 부분", seconds: "영상 길이", name: "작업 이름" }) as [keyof Project, string][]).find(([k]) => JSON.stringify(wrote[k]) !== JSON.stringify(now[k]));
  return at(b[0] ?? (now.sources[0] && { ...EMPTY_CUT, source: now.sources[0].id }), `${rest?.[1] ?? "작업"} 변경`);
}
const EMPTY_CUT: Cut = { id: "", source: "", from: 0, seconds: 0, frame: { view: "fill", x: 0, y: 0, zoom: 1 }, motion: "none", texts: [], volume: 0, reason: "", next: "" };

/** 들리는 소리 조각. 미리 보기와 저장이 같은 목록을 쓴다 */
export function soundsOf(p: Pick<Project, "id" | "sources" | "music">, edit: EditPlan): SoundPart[] {
  const parts = heardIn(edit).flatMap((h): SoundPart[] => {
    const s = p.sources.find((x) => x.id === h.source);
    if (s && !s.hasSound) return [];
    const name = s ? s.shows || s.name : edit.sounds?.find((x) => x.source === h.source)?.name;
    return [{ url: mediaUrl(p.id, h.source), start: h.start, offset: h.from, seconds: h.seconds, volume: h.volume, name, ...(h.cut === null ? {} : { cut: h.cut }) }];
  });
  if (p.music && p.music.volume > 0) parts.push({ url: mediaUrl(p.id, p.music.file), start: 0, offset: 0, seconds: editSeconds(edit), volume: p.music.volume, name: p.music.name, loop: true, fadeOut: 1, dips: p.music.under ? parts.map((x) => ({ from: x.start, to: x.start + x.seconds })) : [] });
  return parts;
}

/** 대화에 건넬 이번 홍보의 자료가 있는지. 가게 정보만으로는 부탁이 되지 않는다 */
export const hasStory = (p: Pick<Project, "sources" | "brief">) => chosen(p).length > 0 || [p.brief.notice, p.brief.product, p.brief.price, p.brief.until].some((v) => v.trim());
/** 한 번에 건네는 글의 길이 (main.cjs firstOf) */
export const FIRST_MAX = 2000;
/** 사이트 만들기 대화에 건넬 첫 부탁: 적힌 홍보 정보만 */
export function firstWords(b: Brief, channel: Exclude<ChannelId, "reels">): string {
  const f = factsOf(b);
  const ask = `${[f.shop, f.headline].filter(Boolean).join(" ")} ${channel === "blog" ? "블로그 글" : CHANNELS[channel]} 만들어 줘`;
  return [ask, priceLines(b).join(" · "), f.action, b.hours.trim() && `영업시간 ${b.hours.trim()}`, b.notice.trim()].filter(Boolean).join("\n");
}
