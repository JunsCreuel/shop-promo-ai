import type { BridgeSlot, BridgeState } from "@/lib/studio/bridge";
import { FIX_MAX } from "@/lib/studio/bridge";
import type { Project } from "./project";

/** 사이트가 그린 시안 한 장. 그림은 작업 폴더에 사본을 두고 덮어쓰지 않는다 */
export type Draft = { id: string; /** 디자인 안에서 V 번호 */ n: number; design: string; slot: number; /** 사이트에 저장된 주소. 같은 주소는 같은 시안 */ src: string; file: string; w: number; h: number; at: string; look: string; /** 고치기 전 시안의 번호 */ of?: number; /** 사장님이 확정한 때 */ ok?: string };
/** 시안 한 장에 남긴 수정 요청. 자리는 그림 안 비율(%)이고 그림 파일에는 합치지 않는다 */
export type Note = { id: string; draft: string; n: number; x: number | null; y: number | null; text: string; by: string; at: string; /** 고친 시안에서 확인한 때. 사장님 확정과는 다르다 */ done?: string };
/** 대화에서 확인한 의뢰. 프로그램을 다시 켜도 남는다 */
export type Order = { key: string; design: string; rows: NonNullable<BridgeState["rows"]>; said: string[]; /** 프로그램이 만들어 건넨 첫 글과, 화면에 보일 원래 글 */ first?: { sent: string; show: string }; /** 대화에 건넨 자료 */ sent: string[]; place: string; print: string; except: string };
export const newOrder = (key: string, design = ""): Order => ({ key, design, rows: [], said: [], sent: [], place: "", print: "", except: "" });

type Has<K extends keyof Project> = Pick<Project, K>;
const ASSET = /^\/api\/designs\/([A-Za-z0-9_-]{6,40})\/asset\//;
export const designOfSrc = (src: string) => ASSET.exec(src)?.[1] ?? "";

export const orderOf = (p: Has<"orders">, key: string, design = "") => p.orders.find((o) => design && o.design === design) ?? p.orders.find((o) => o.key === key && (!o.design || !design || o.design === design));
/** 의뢰 하나를 고친다. 없으면 만든다 */
export function withOrder(p: Project, key: string, design: string, part: Partial<Order>): Project {
  const old = orderOf(p, key, design);
  const next = { ...(old ?? newOrder(key, design)), ...(design ? { design } : {}), ...part };
  if (old && JSON.stringify(old) === JSON.stringify(next)) return p;
  return { ...p, orders: old ? p.orders.map((o) => (o === old ? next : o)) : [...p.orders, next] };
}
/** 만들기 전에 프로그램을 닫은 대화 */
export const leftOrder = (p: Has<"orders">, open: readonly string[] = []) => p.orders.findLast((o) => !o.design && o.said.length > 0 && !open.includes(o.key));

export const draftsOf = (p: Has<"drafts">, design: string) => (design ? p.drafts.filter((d) => d.design === design) : []);
export type Fresh = { slot: number; src: string; look: string; prev: string };
/** 아직 가져오지 않은 그림. 고치기 전 그림이 먼저 */
export function freshOf(p: Has<"drafts">, slots: readonly BridgeSlot[]): Fresh[] {
  const known = new Set(p.drafts.map((d) => d.src));
  return slots
    .flatMap((s): Fresh[] => [
      { slot: s.slot, src: s.prev, look: s.look, prev: "" },
      { slot: s.slot, src: s.src, look: s.look, prev: s.prev },
    ])
    .filter((f, i, all) => designOfSrc(f.src) && !known.has(f.src) && all.findIndex((x) => x.src === f.src) === i);
}
export function withDraft(p: Project, f: Fresh, pic: { file: string; w: number; h: number }, at: string): Project {
  if (p.drafts.some((d) => d.src === f.src)) return p;
  const design = designOfSrc(f.src);
  const mine = draftsOf(p, design);
  const of = f.prev ? mine.find((d) => d.src === f.prev)?.n : undefined;
  return { ...p, drafts: [...p.drafts, { id: crypto.randomUUID(), n: Math.max(0, ...mine.map((d) => d.n)) + 1, design, slot: f.slot, src: f.src, ...pic, at, look: f.look, ...(of ? { of } : {}) }] };
}
/** 처음 두 자리의 첫 그림이 첫 시안 */
const isFirst = (d: Draft, all: readonly Draft[]) => !d.of && d.slot < 2 && !all.some((x) => x.slot === d.slot && x.n < d.n);
export const draftName = (d: Draft, all: readonly Draft[]) => (d.of ? "수정 시안" : isFirst(d, all) ? "첫 시안" : "추가 시안");
export const draftInfo = (d: Draft, all: readonly Draft[]) => [`V${d.n}`, d.ok ? "사장님 확정" : d.of ? `V${d.of} 수정` : isFirst(d, all) ? "최초 생성" : "새로 생성", d.look].filter(Boolean).join(" · ");
export const parentOf = (d: Draft, all: readonly Draft[]) => all.find((x) => x.n === d.of);
export const childOf = (d: Draft, all: readonly Draft[]) => all.findLast((x) => x.of === d.n);

const byN = (a: Note, b: Note) => a.n - b.n;
/** 이 시안과, 여기까지 고쳐 온 앞 시안들에 남긴 요청 */
export function notesFor(p: Has<"notes">, d: Draft, all: readonly Draft[]): Note[] {
  const ids: string[] = [];
  for (let at: Draft | undefined = d; at && !ids.includes(at.id); at = parentOf(at, all)) ids.push(at.id);
  return p.notes.filter((n) => ids.includes(n.draft)).sort(byN);
}
/** 번호는 디자인 안에서 이어진다. 시안의 번호와 목록의 번호가 같다 */
export function withNote(p: Project, d: Draft, at: { x: number; y: number } | null, text: string, when: string): Project {
  const ids = new Set(draftsOf(p, d.design).map((x) => x.id));
  const n = Math.max(0, ...p.notes.filter((x) => ids.has(x.draft)).map((x) => x.n)) + 1;
  return { ...p, notes: [...p.notes, { id: crypto.randomUUID(), draft: d.id, n, x: at?.x ?? null, y: at?.y ?? null, text: text.trim(), by: "담당자", at: when }] };
}
const third = (v: number, names: readonly [string, string, string]) => names[v < 34 ? 0 : v < 67 ? 1 : 2];
/** 시안에서 그 자리를 부르는 말 */
export const placeWord = (n: Pick<Note, "x" | "y">): string => {
  if (n.x === null || n.y === null) return "";
  const [v, h] = [third(n.y, ["위", "가운데", "아래"]), third(n.x, ["왼쪽", "가운데", "오른쪽"])];
  return v === h ? "한가운데" : `${v} ${h}`;
};
/** 고쳐 그릴 때 보낼 말. 번호는 그림에 찍힐 수 있어 넣지 않는다 */
export const fixText = (notes: readonly Note[]): string => notes.map((n) => [placeWord(n), n.text.replace(/\s+/g, " ").trim()].filter(Boolean).join(": ")).join("\n");
export const fixable = (notes: readonly Note[]) => fixText(notes).length <= FIX_MAX;

/** 시안이 무대 안에 다 들어오는 너비 */
export function fitWidth(box: { w: number; h: number }, ratio: number, two: boolean): number {
  const [w, h] = [(box.w - (two ? 88 : 60)) / (two ? 2 : 1), box.h - (two ? 80 : 46)];
  return Math.max(80, Math.min(w, h * ratio));
}
export const ZOOM = { min: 0.5, max: 2.5, step: 0.25 } as const;

const PRICE = /\d[\d,.]*\s*만?\s*원/g;
export type Facts = { shop: string; title: string; use: string; kind: string; price: string; words: string; wish: string; said: string };
/** 화면에 보일 의뢰 정보: 대화에서 확인한 것이 먼저, 없으면 적어 둔 홍보 정보 */
export function factsFor(p: Pick<Project, "brief" | "name">, o: Order | undefined): Facts {
  const row = (key: string) => o?.rows.find((r) => r.key === key)?.value.trim() ?? "";
  // 프로그램이 건넨 부탁 말("포스터 만들어 줘")은 넣을 문구가 아니다
  const head = o?.first?.sent.trim().split("\n")[0].trim() ?? "";
  const asked = head.endsWith("만들어 줘") && !o?.first?.show.includes(head) ? head : "";
  const words = [row("content"), row("menus"), row("offer")].flatMap((t) => t.split("\n")).filter((t) => t && t !== asked).join("\n");
  const price = p.brief.price.trim() || [...new Set(words.match(PRICE) ?? [])].join(", ");
  return {
    shop: p.brief.shop.trim() || row("name"),
    title: p.brief.product.trim() || words.split("\n")[0]?.slice(0, 40) || p.name,
    use: row("situation"),
    kind: row("goods") || "포스터",
    // 가게 이름은 가격 다음에 묻는다
    price: price || (row("situation") && row("name") ? "표기 안 함" : ""),
    words,
    wish: [row("wish"), row("design")].filter(Boolean).join(" · "),
    said: (o?.said.length ? o.said.map((t, i) => (i === 0 && o.first && t.trim() === o.first.sent.trim() ? o.first.show : t)) : [p.brief.notice])
      .flatMap((t) => t.split("\n").map((l) => l.trim()))
      .filter((l, i, all) => l && l !== asked && l !== row("name") && all.indexOf(l) === i)
      .join("\n"),
  };
}
