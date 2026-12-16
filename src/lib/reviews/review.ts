import { z } from "zod";
import { GOALS, factsOf, headline, priceLines, type Brief } from "@/lib/reels/brief";
import { cutStart, editSeconds, type EditPlan } from "@/lib/reels/edit";
import { INFO_LABEL } from "@/lib/reels/refs";

/**
 * 사장님 검토: 스튜디오에서 만든 릴스 시안 하나에 주소 하나 (/review/{token}, 로그인 없음).
 * 확정과 수정 요청은 가장 새 시안에서만 받는다. 확정해도 게시되지 않는다.
 */
export const TOKEN = /^[A-Za-z0-9_-]{32}$/;
export const WORK_ID = /^[0-9a-f-]{36}$/;
/** 서버가 한 번에 받을 수 있는 크기(32MB) 안 */
export const VIDEO_BYTES = 28 * 1024 * 1024;
export const ASK_MAX = 400;
export const ASKS_MAX = 50;
/** 마지막 링크를 만든 뒤 이만큼 지나면 영상과 요청을 지운다 */
export const KEEP_DAYS = 90;

/** 장면 그림과 첫 화면 그림의 글자 수. 장면 30개를 다 넣어도 문서 하나(1MB)에 든다 */
export const THUMB_MAX = 24_000;
export const POSTER_MAX = 160_000;
const jpeg = (max: number) => z.string().max(max).regex(/^(data:image\/jpeg;base64,[A-Za-z0-9+/]+=*)?$/);
const text = (max: number) => z.string().trim().min(1).max(max);
export const metaSchema = z.object({
  work: z.string().regex(WORK_ID),
  n: z.number().int().min(1).max(99),
  shop: z.string().trim().max(60),
  title: text(80),
  seconds: z.number().positive().max(600),
  facts: z.array(z.object({ label: text(20), value: text(300) })).max(10),
  /** 사장님이 마지막으로 받은 시안과 다른 점 */
  changed: z.array(text(120)).max(40),
  /** 재생하기 전에 보이는 그림 */
  poster: jpeg(POSTER_MAX),
  cuts: z
    .array(z.object({ id: z.string().min(1).max(60), name: text(60), start: z.number().min(0), thumb: jpeg(THUMB_MAX) }))
    .min(1)
    .max(30),
});
export type ReviewMeta = z.infer<typeof metaSchema>;

/** id 는 보내는 쪽이 정한다. 같은 id 로 다시 오면 한 번만 남는다 */
export const answerSchema = z.discriminatedUnion("do", [
  z.object({ do: z.literal("ok") }),
  z.object({ do: z.literal("ask"), id: z.uuid(), at: z.number().min(0).max(600).nullable(), text: text(ASK_MAX) }),
]);
export type ReviewAnswer = z.infer<typeof answerSchema>;
/** at 이 null 이면 영상 전체 */
export type ReviewAsk = { id: string; at: number | null; cut: string | null; text: string; sentAt: string };
export type ReviewState = { okAt: string | null; asks: ReviewAsk[] };
export type ReviewRow = Omit<ReviewMeta, "work"> & ReviewState;
/** 사장님 화면이 받는 것. latest = 더 새 시안 */
export type ReviewView = ReviewRow & { token: string; latest: { token: string; n: number } | null };
/** 스튜디오가 받는 답 */
export type ReviewNews = ReviewState & { work: string; n: number };

/** 그 시각에 보이는 장면 */
export const sceneAt = <C extends { start: number }>(cuts: readonly C[], t: number): number => Math.max(0, cuts.findLastIndex((c) => c.start <= t + 0.001));

/** 답 하나를 반영한 상태. 확정한 뒤 수정 요청이 오면 확정은 풀린다 */
export function applyAnswer(now: ReviewState, cuts: ReviewMeta["cuts"], a: ReviewAnswer, at: string): ReviewState {
  if (a.do === "ok") return now.okAt ? now : { ...now, okAt: at };
  if (now.asks.some((x) => x.id === a.id)) return now;
  return { okAt: null, asks: [...now.asks, { id: a.id, at: a.at, cut: a.at === null ? null : cuts[sceneAt(cuts, a.at)].id, text: a.text, sentAt: at }] };
}

/** 사장님이 확인할 조건. 적은 값만 */
export function factRows(b: Brief): ReviewMeta["facts"] {
  const goal = GOALS[b.goal];
  const rows: [string, string][] = [
    ["상품", b.product],
    [INFO_LABEL.price, priceLines(b).join(" · ")],
    [goal.until, factsOf(b).until],
    [b.goal === "visit" ? "문의" : goal.channel || "문의", b.contact],
    [INFO_LABEL.address, b.address],
    [INFO_LABEL.hours, b.hours],
  ];
  return rows.flatMap(([label, v]) => (v.trim() ? [{ label, value: v.replace(/\s+/g, " ").trim().slice(0, 300) }] : []));
}

/** 시안 하나를 사장님께 보일 모습으로 */
export function metaOf(o: { work: string; n: number; name: string; brief: Brief; edit: EditPlan; changed: readonly string[]; nameOf: (source: string) => string; poster: string; thumbs: readonly string[] }): ReviewMeta {
  const title = o.name.trim() && o.name !== "새 홍보" ? o.name.trim() : headline(o.brief) || o.name;
  return {
    work: o.work,
    n: o.n,
    shop: o.brief.shop.trim().slice(0, 60),
    title: (title.includes("릴스") ? title : `${title} 릴스`).slice(0, 80),
    seconds: editSeconds(o.edit),
    facts: factRows(o.brief),
    changed: o.changed.slice(0, 40).map((c) => c.slice(0, 120)),
    poster: o.poster,
    cuts: o.edit.cuts.map((c, i) => ({ id: c.id, name: (o.nameOf(c.source) || `장면 ${i + 1}`).slice(0, 60), start: cutStart(o.edit, i), thumb: o.thumbs[i] ?? "" })),
  };
}
