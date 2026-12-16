import { GOALS, type Brief } from "@/lib/reels/brief";
import { bledArea, placePhoto, type Laid, type PartBox } from "./layout";
import { PART_IDS, UNIT, factTexts, paperName, type OutId, type PartId, type Poster } from "./poster";

/** ok = 재서 확인함, fix = 고쳐야 함, note = 알고 있으면 됨 */
export type Check = { key: string; state: "ok" | "fix" | "note"; text: string; go?: PartId | "photo" | "print" };
/** 재단선에서 이만큼 안쪽에 글이 있어야 한다 (mm) */
const SAFE_MM = 5;
const SAFE_SNS = 24;
const LOW_PPI = 150;

export const partLabel = (id: PartId, b: Pick<Brief, "goal">): string => {
  const goal = GOALS[b.goal];
  return { shop: "가게 이름", title: "상품명", until: goal.until, price: "가격", contact: goal.channel || "연락 받는 곳" }[id];
};
/** 계정 이름 없이 "DM"만 적힘 */
export const bareDm = (text: string) => /^(인스타(그램)?\s*)?(dm|디엠|카톡|카카오톡|인스타(그램)?)$/i.test(text.trim());
const hit = (a: PartBox, b: PartBox) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 4 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 4;

type Given = { poster: Poster; out: OutId; laid: Laid; brief: Brief; texts: Record<PartId, string>; media: { w: number; h: number } | null };
/** 화면에 놓인 값으로 실제로 잰 것만 적는다 */
export function checksOf({ poster, out, laid, brief, texts, media }: Given): Check[] {
  const label = (id: PartId) => partLabel(id, brief);
  const { print } = poster;
  const list: Check[] = [];
  const door = out === "door";
  if (door) list.push(print ? { key: "print", state: "ok", text: `인쇄 규격 ${paperName(print)} · 재단 여백 ${print.bleed}mm`, go: "print" } : { key: "print", state: "fix", text: "인쇄 규격 확인 필요", go: "print" });

  for (const id of ["title", "until", "price"] as const) if (!texts[id].trim()) list.push({ key: `empty-${id}`, state: "note", text: `${label(id)} 없음`, go: id });
  if (!door || print) {
    const edge = door && print ? (SAFE_MM / print.w) * UNIT : SAFE_SNS;
    const near = laid.parts.filter((p) => p.x0 < edge || p.y0 < edge || p.x1 > laid.w - edge || p.y1 > laid.h - edge);
    if (near.length) list.push(...near.map((p): Check => ({ key: `edge-${p.id}`, state: "fix", text: `${label(p.id)} ${door ? "재단선" : "가장자리"}에 가까움`, go: p.id })));
    else if (laid.parts.length) list.push({ key: "edge", state: "ok", text: door ? "모든 문구 재단선 안" : "모든 문구 화면 안" });
  }
  laid.parts.forEach((a, i) => laid.parts.slice(i + 1).forEach((b) => hit(a, b) && list.push({ key: `hit-${a.id}-${b.id}`, state: "fix", text: `${label(a.id)} · ${label(b.id)} 겹침`, go: b.id })));

  const { word } = GOALS[brief.goal];
  if (word || texts.contact.trim()) {
    const shown = laid.parts.some((p) => p.id === "contact");
    if (!shown) list.push({ key: "contact", state: "fix", text: `${label("contact")} 없음`, go: "contact" });
    else if (door && bareDm(texts.contact)) list.push({ key: "contact", state: "fix", text: "DM 받을 계정 이름 없음", go: "contact" });
    else list.push({ key: "contact", state: "ok", text: `${word ? `${word} 받는 곳` : label("contact")} 적힘` });
  }
  const facts = factTexts(brief);
  for (const id of PART_IDS) if (poster.words[id] !== undefined && poster.words[id] !== facts[id]) list.push({ key: `own-${id}`, state: "note", text: `${label(id)} 홍보 정보와 다름`, go: id });
  if (!laid.photo) list.push({ key: "photo", state: "note", text: "사진 없음", go: "photo" });
  if (door && print && media && laid.photo) {
    const placed = placePhoto(poster.outs.door.photo, bledArea(laid, laid.photo, (print.bleed / print.w) * UNIT), media.w, media.h);
    const ppi = Math.round(media.w / (((placed.w / UNIT) * print.w) / 25.4));
    list.push({ key: "ppi", state: ppi < LOW_PPI ? "note" : "ok", text: ppi < LOW_PPI ? `사진 해상도 낮음 · ${ppi}ppi` : `사진 해상도 ${ppi}ppi`, go: "photo" });
  }
  return list;
}
