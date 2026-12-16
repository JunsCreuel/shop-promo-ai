import { medicalAdWords } from "@/components/auto-banner/medicalAd";
import { GOALS, briefText, type Brief } from "./brief";
import type { Box } from "./edit";
import { industryRule } from "./refs";
import { ROLES, ROLE_IDS, type Role, type Source } from "./source";

/** 원본을 보고 적은 것. 편집 차례와 길이는 여기서 정하지 않는다 (planEdits) */
export type Seen = Pick<Source, "id" | "role" | "shows" | "ask" | "say" | "subject" | "point"> & { reveal: number | null; /** 동영상에서 서로 다른 장면이 보이는 시각 */ scenes?: { at: number; shows: string; role: Role }[] };
export type LookInput = { id: string; kind: "photo" | "video"; length: number; frames: { at: number; jpeg: string }[] };

const SAY_MAX = 18;

export function lookAsk(b: Brief, sources: readonly Pick<LookInput, "id" | "kind" | "length">[]): string {
  return `동네 가게 홍보 릴스를 편집하기 전에 원본을 살펴봅니다. 위 사진들은 원본 ${sources.length}개에서 뽑은 화면이고, 동영상은 같은 원본의 여러 시각입니다.

[이번 홍보]
업종: ${industryRule(b.industry).label}
목적: ${GOALS[b.goal].label}
가게: ${b.shop || "(안 적음)"}
상품: ${b.product || "(안 적음)"}
그 밖에 적힌 것: ${[b.price, b.until, b.notice].filter(Boolean).join(" / ") || "없음"}

[원본마다 적을 것]
- shows: 눈에 보이는 것만 한 줄. 보이지 않는 맛 · 재료 · 양은 쓰지 않는다.
- role: ${ROLE_IDS.map((r) => `${r}(${ROLES[r]})`).join(", ")} 가운데 하나.
- ask: 이 상품을 처음 보는 손님이 궁금해할 점 가운데, 바로 이 화면이 눈으로 답해 주는 것 하나. 답이 보이지 않으면 빈 글.
- say: 그 답을 가게 주인이 말하듯 ${SAY_MAX}자 안으로. 화면 속 동작을 받아 적지 않는다. ask 가 비면 빈 글. 예약 · 주문 방법, 가격, 날짜는 쓰지 않는다.
- subject: 상품 전체가 들어가는 네모. point: 글자로 가리면 안 되는 가장 중요한 부분의 네모. 왼쪽 위가 0,0 이고 오른쪽 아래가 1,1.
- reveal: 동영상에서 가려져 있던 것이 드러나거나 동작이 끝나는 시각(초). 없거나 사진이면 null.
- scenes: 동영상에서 서로 다른 장면마다 하나씩. at 은 위에 적힌 시각 가운데 하나, shows 는 그때 보이는 것 한 줄, role 은 위와 같은 종류. 비슷한 화면은 하나만, 사진이면 빈 목록.

[쓰지 않는 말]
"역대급 · 무조건 · 저장하세요 · 최고 · 1등" 같은 말과, 적혀 있지 않은 수량 · 할인 · 원산지.`;
}

const box = { type: "object", additionalProperties: false, required: ["x0", "y0", "x1", "y1"], properties: { x0: { type: "number" }, y0: { type: "number" }, x1: { type: "number" }, y1: { type: "number" } } };
export const LOOK_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["sources"],
  properties: {
    sources: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "shows", "role", "ask", "say", "subject", "point", "reveal", "scenes"],
        properties: { id: { type: "string" }, shows: { type: "string" }, role: { type: "string", enum: ROLE_IDS }, ask: { type: "string" }, say: { type: "string" }, subject: box, point: box, reveal: { type: ["number", "null"] }, scenes: { type: "array", items: { type: "object", additionalProperties: false, required: ["at", "shows", "role"], properties: { at: { type: "number" }, shows: { type: "string" }, role: { type: "string", enum: ROLE_IDS } } } } },
      },
    },
  },
};

const HARD_SELL = /역대급|무조건|저장(?:하|해|각)|최고|1등|일등|필수템|꿀팁|미친|레전드|강추/;
const CHANNEL = /DM|디엠|댓글|링크|전화|카톡|네이버|인스타|팔로우/i;
/** 화면에 붙일 수 있는 말인지: 적지 않은 숫자 · 접수처 · 과장된 말이 없어야 한다 */
export function sayable(text: string, b: Brief): boolean {
  // 숫자는 단위까지 같이 견준다 ("12월"이 적혀 있다고 "12개"를 쓰지 않게)
  const numbers = (t: string) => t.replace(/[,\s]/g, "").match(/\d+[가-힣%]?/g) ?? [];
  const known = new Set(numbers(briefText(b)));
  const strange = numbers(text).some((n) => !known.has(n));
  return Boolean(text) && text.length <= SAY_MAX + 4 && !strange && !HARD_SELL.test(text) && !CHANNEL.test(text) && !(industryRule(b.industry).medical && medicalAdWords(text).length);
}

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
function tidyBox(v: unknown): Box | null {
  const o = (v ?? {}) as Record<string, unknown>;
  const [x0, y0, x1, y1] = ["x0", "y0", "x1", "y1"].map((k) => Math.min(1, Math.max(0, Number(o[k]))));
  return [x0, y0, x1, y1].every(Number.isFinite) && x1 - x0 > 0.03 && y1 - y0 > 0.03 ? { x0, y0, x1, y1 } : null;
}

/** 보낸 원본 것만, 쓸 수 있는 말만 남긴다 */
export function tidyLook(raw: unknown, b: Brief, sources: readonly Pick<LookInput, "id" | "kind" | "length">[]): Seen[] {
  const rows = (raw as { sources?: unknown } | null)?.sources;
  if (!Array.isArray(rows)) return [];
  return sources.flatMap((s) => {
    const r = rows.find((x) => x && typeof x === "object" && (x as { id?: unknown }).id === s.id) as Record<string, unknown> | undefined;
    if (!r) return [];
    const say = clean(r.say, 60);
    const ok = sayable(say, b);
    const subject = tidyBox(r.subject) ?? { x0: 0.15, y0: 0.15, x1: 0.85, y1: 0.85 };
    const reveal = s.kind === "video" && typeof r.reveal === "number" && r.reveal > 0 && r.reveal < s.length ? Math.round(r.reveal * 100) / 100 : null;
    const roleOf = (v: unknown): Role => (ROLE_IDS.includes(v as Role) ? (v as Role) : "detail");
    const scenes = (s.kind === "video" && Array.isArray(r.scenes) ? (r.scenes as unknown[]) : []).slice(0, 8).flatMap((x) => {
      const o = (x ?? {}) as Record<string, unknown>;
      const at = Number(o.at);
      return Number.isFinite(at) && at >= 0 && at < s.length && clean(o.shows, 60) ? [{ at: Math.round(at * 100) / 100, shows: clean(o.shows, 60), role: roleOf(o.role) }] : [];
    });
    return [{ id: s.id, role: roleOf(r.role), shows: clean(r.shows, 120), ask: ok ? clean(r.ask, 40) : "", say: ok ? say : "", subject, point: tidyBox(r.point) ?? subject, reveal, ...(scenes.length ? { scenes } : {}) }];
  });
}

/** 살펴본 결과를 원본에 적는다. 담당자가 직접 고친 칸과 순간의 설명은 남긴다 */
export function applySeen(s: Source, o: Seen): Source {
  const { reveal, scenes = [], ...rest } = o;
  const hand = new Set<string>(s.hand);
  const mine = hand.has("moments") && s.moments.some((m) => m.kind === "reveal");
  const moments = s.moments.filter((m) => reveal === null || mine || m.kind !== "reveal").map((m) => ({ ...m }));
  if (reveal !== null && !mine) moments.push({ at: reveal, kind: "reveal", note: "" });
  for (const c of scenes) {
    const near = moments.filter((m) => m.kind !== "sound").sort((a, b) => Math.abs(a.at - c.at) - Math.abs(b.at - c.at))[0];
    if (near && Math.abs(near.at - c.at) < 1) Object.assign(near, { note: near.note || c.shows, role: near.role ?? c.role });
    else moments.push({ at: c.at, kind: "change", note: c.shows, role: c.role });
  }
  const fresh = Object.fromEntries(Object.entries(rest).filter(([k]) => !hand.has(k))) as Partial<Seen>;
  return { ...s, ...fresh, moments: moments.sort((a, b) => a.at - b.at) };
}
