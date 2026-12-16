import { GOALS, factsOf, type Brief } from "@/lib/reels/brief";
import type { FactKey, TextFont } from "@/lib/reels/edit";
import { contrast, hexLuma, type Source } from "@/lib/reels/source";

/** 포스터를 쓸 곳. 구도는 곳마다 따로 기억한다 */
export const OUTS = { door: "매장 유리문", sns: "SNS 게시물" } as const;
export type OutId = keyof typeof OUTS;
export const OUT_IDS = Object.keys(OUTS) as OutId[];

export type PartId = "shop" | "title" | "until" | "price" | "contact";
export const PART_IDS: readonly PartId[] = ["shop", "title", "until", "price", "contact"];

/** k = 기본 크기의 몇 배, dx · dy = 제자리에서 옮긴 거리 (포스터 폭 = 1) */
export type PartLook = { k: number; dx: number; dy: number; off?: true };
export const PLAIN: PartLook = { k: 1, dx: 0, dy: 0 };
export const K = { min: 0.6, max: 1.8 } as const;
/** source = 원본 파일 (빈 글이면 사진 없이 글자만). x · y = 사진에서 가운데 둘 자리 (0~1). at = 영상에서 쓸 화면의 초 */
export type PhotoLook = { source: string; at: number; x: number; y: number; zoom: number };
export const ZOOM = { min: 1, max: 3 } as const;
export type OutLook = { photo: PhotoLook; parts: Partial<Record<PartId, PartLook>>; /** 글자 띠의 여백 배수 */ air: number };

export const PAPERS = { a4: { label: "A4", w: 210, h: 297 }, a3: { label: "A3", w: 297, h: 420 }, a2: { label: "A2", w: 420, h: 594 } } as const;
export type PaperId = keyof typeof PAPERS | "custom";
/** 재단한 뒤 크기와 사방으로 더 인쇄할 폭 (mm) */
export type Print = { paper: PaperId; w: number; h: number; bleed: number };
export const PRINT_MM = { min: 100, max: 1200 } as const;
export const SNS = { portrait: { label: "세로 4:5", w: 1080, h: 1350 }, square: { label: "정사각 1:1", w: 1080, h: 1080 } } as const;
export type SnsId = keyof typeof SNS;

export type Look = { band: string; fonts: Partial<Record<PartId, TextFont>>; outs: Record<OutId, OutLook>; print: Print | null; sns: SnsId };
/** 파일로 저장한 때의 모습. 나중에 고쳐도 바뀌지 않는다 */
export type PosterSave = { n: number; at: string; out: OutId; thumb: string; texts: Record<PartId, string>; look: Look };
export type Poster = Look & {
  /** 이 포스터에서만 다르게 쓴 문구. 적지 않은 칸은 홍보 정보를 따른다 */
  words: Partial<Record<PartId, string>>;
  locks: (PartId | "photo")[];
  saves: PosterSave[];
};

const NO_PHOTO: PhotoLook = { source: "", at: 0, x: 0.5, y: 0.5, zoom: 1 };
const look = (s: Source | null): OutLook => ({ photo: s ? photoOf(s) : NO_PHOTO, parts: {}, air: 1 });
/** 글자만 있는 포스터의 바탕색. 첫째가 처음 색 */
export const WORD_BANDS = ["#F4EDE3", "#222222", "#6B1420", "#17483A", "#1B3A6B"] as const;
/** 자료를 처음 넣을 때: 대상을 가운데로 */
export const photoOf = (s: Source): PhotoLook => ({ source: s.id, at: s.kind === "video" ? (s.moments.find((m) => m.kind === "reveal")?.at ?? s.length / 2) : 0, x: (s.subject.x0 + s.subject.x1) / 2, y: (s.subject.y0 + s.subject.y1) / 2, zoom: 1 });
/** 자료가 없으면 글자만으로 짠다 */
export const newPoster = (s: Source | null, band: string): Poster => ({ band, fonts: {}, outs: { door: look(s), sns: look(s) }, print: null, sns: "portrait", words: {}, locks: [], saves: [] });
/** 처음에 쓸 자료: 사진 먼저, 전체 모습 먼저 */
export const leadOf = (sources: readonly Source[]): Source | undefined => {
  const rank = (s: Source) => (s.kind === "photo" ? 0 : 10) + (s.role === "whole" || s.role === "inside" ? 0 : s.role === "sign" ? 2 : 1);
  return [...sources].sort((a, b) => rank(a) - rank(b))[0];
};

// ── 문구
/** 이 문구가 따르는 홍보 정보 한 칸 */
export const fieldOf = (id: PartId, b: Pick<Brief, "goal">): "shop" | "product" | "until" | "price" | "address" | "contact" => ({ shop: "shop", title: "product", until: "until", price: "price", contact: b.goal === "visit" ? "address" : "contact" } as const)[id];
/** 같은 정보를 쓰는 릴스 자막 */
export const FACTS: Record<PartId, readonly FactKey[]> = { shop: ["shop"], title: ["product", "headline"], until: ["until", "action"], price: ["price"], contact: ["action"] };

/** 홍보 정보에서 온 문구 */
export function factTexts(b: Brief): Record<PartId, string> {
  const f = factsOf(b);
  const { word } = GOALS[b.goal];
  return { shop: f.shop, title: f.product, until: f.until && word && !f.until.includes(word) ? `${f.until} ${word}` : f.until, price: f.price, contact: b[fieldOf("contact", b)].trim() };
}
/** 포스터에 나가는 문구. 매장용과 SNS용이 늘 같은 값을 쓴다 */
export const textsOf = (p: Pick<Poster, "words">, b: Brief): Record<PartId, string> => ({ ...factTexts(b), ...p.words });

// ── 고치기
/** 이 자료를 포스터 사진으로. 글자만 있던 포스터면 두 쪽에 같이 넣고 바탕을 사진 색으로 */
export function withPhoto(p: Poster, out: OutId, s: Source, band: string): Poster {
  const put = (id: OutId): OutLook => ({ ...p.outs[id], photo: photoOf(s) });
  return p.outs[out].photo.source ? { ...p, outs: { ...p.outs, [out]: put(out) } } : { ...p, band, outs: { door: put("door"), sns: put("sns") } };
}
export const partOf = (o: OutLook, id: PartId): PartLook => o.parts[id] ?? PLAIN;
export const withOut = (p: Poster, out: OutId, part: Partial<OutLook>): Poster => ({ ...p, outs: { ...p.outs, [out]: { ...p.outs[out], ...part } } });
export const withPart = (p: Poster, out: OutId, id: PartId, part: Partial<PartLook>): Poster => withOut(p, out, { parts: { ...p.outs[out].parts, [id]: { ...partOf(p.outs[out], id), ...part } } });
export const isLocked = (p: Pick<Poster, "locks">, id: PartId | "photo") => p.locks.includes(id);
/** 잠그면 지금 문구가 그대로 남는다. 풀 때 홍보 정보와 같으면 다시 따라간다 */
export function withLock(p: Poster, id: PartId | "photo", on: boolean, b: Brief): Poster {
  const locks = on ? [...new Set([...p.locks, id])] : p.locks.filter((x) => x !== id);
  if (id === "photo") return { ...p, locks };
  if (on) return { ...p, locks, words: { ...p.words, [id]: textsOf(p, b)[id] } };
  return withWord({ ...p, locks }, id, textsOf(p, b)[id], b);
}
/** 이 포스터에만 쓰는 문구. 홍보 정보와 같아지면 따로 적어 두지 않는다 */
export function withWord(p: Poster, id: PartId, text: string, b: Brief): Poster {
  return text === factTexts(b)[id] ? withoutWord(p, id) : { ...p, words: { ...p.words, [id]: text } };
}
/** 다시 홍보 정보를 따라가게 */
export function withoutWord(p: Poster, id: PartId): Poster {
  const { [id]: _old, ...words } = p.words;
  return { ...p, words };
}
/** 손댄 자리만 처음 배치로. 잠근 것은 그대로 */
export const resetParts = (p: Poster, out: OutId): Poster => withOut(p, out, { air: 1, parts: Object.fromEntries(PART_IDS.flatMap((id) => (isLocked(p, id) && p.outs[out].parts[id] ? [[id, p.outs[out].parts[id]]] : []))) });

const sameLook = (a: Look, at: Record<PartId, string>, b: PosterSave) => {
  const key = (l: Look, t: Record<PartId, string>) => JSON.stringify([l.band, l.fonts, l.outs[b.out], b.out === "door" ? l.print : l.sns, PART_IDS.map((i) => t[i])]);
  return key(a, at) === key(b.look, b.texts);
};
export const lookOf = ({ band, fonts, outs, print, sns }: Look): Look => ({ band, fonts, outs, print, sns });
/** 저장한 파일을 적는다. 마지막에 저장한 것과 같으면 차수를 늘리지 않는다 */
export function withSave(p: Poster, out: OutId, thumb: string, texts: Record<PartId, string>, at: string): Poster {
  const mine = p.saves.filter((s) => s.out === out);
  const last = mine[mine.length - 1];
  if (last && sameLook(p, texts, last)) return { ...p, saves: p.saves.map((s) => (s === last ? { ...s, at } : s)) };
  return { ...p, saves: [...p.saves, { n: (last?.n ?? 0) + 1, at, out, thumb, texts, look: lookOf(p) }] };
}
/** 저장했던 구도로. 문구와 다른 쪽 구도는 그대로 */
export const withOld = (p: Poster, s: PosterSave): Poster => ({ ...p, band: s.look.band, fonts: s.look.fonts, outs: { ...p.outs, [s.out]: s.look.outs[s.out] }, ...(s.out === "door" ? { print: s.look.print } : { sns: s.look.sns }) });

/** 띠 위에 쓸 글자색 */
export const inkOn = (band: string) => (contrast(255, hexLuma(band)) >= 4.5 ? "#FFFAF2" : "#222222");
/** 폭 1000 으로 본 높이 */
export const UNIT = 1000;
export const heightOf = (p: Look, out: OutId) => {
  const size = out === "sns" ? SNS[p.sns] : (p.print ?? PAPERS.a3);
  return Math.round((UNIT * size.h) / size.w);
};
export const paperName = (p: Print) => (p.paper === "custom" ? `${p.w} × ${p.h}mm` : PAPERS[p.paper].label);
