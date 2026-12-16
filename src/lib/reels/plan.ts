import { medicalAdWords } from "@/components/auto-banner/medicalAd";
import { ENDING_SECONDS, INFO_LABEL, POST_FIRST, POST_TAGS, REEL_KINDS, industryRule, type InfoKey, type ReelIndustry, type ReelKind } from "./refs";

/** 장면 하나 = 올린 사진 · 영상 하나. *별표*로 감싼 낱말은 강조 색 */
export type ReelScene = {
  /** 구간 이름표 (비교 · 리스트: "1일차", "A 코스") */
  label: string;
  /** 아래쪽 짧은 자막 */
  caption: string;
  seconds: number;
};

export type ReelPlan = {
  kind: ReelKind;
  /** 영상 내내 위에 고정되는 제목 */
  title: string;
  scenes: ReelScene[];
  /** 끝 장면 가게 이름 아래 한 줄 */
  ending: string;
  /** 인스타에 올릴 글 */
  post: string;
};

export type ReelOrder = {
  industry: ReelIndustry;
  kind: ReelKind;
  shop: string;
  /** 알릴 내용 */
  notice: string;
  info: Partial<Record<InfoKey, string>>;
  /** 사진 · 영상마다 무엇이 찍혔는지 (순서대로, 빈 글 가능). 길이 = 장면 수 */
  shots: string[];
};

const TITLE_MAX = 24;
const LABEL_MAX = 10;
const CAPTION_MAX = 30;
const ENDING_MAX = 24;

/** 강조 표시를 뺀 글자 (길이 재기 · 검사용) */
export const plain = (text: string) => text.replace(/\*/g, "");
const clean = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
const round1 = (n: number) => Math.round(n * 10) / 10;

function cut(text: string, max: number): string {
  if (plain(text).length <= max) return text;
  const words = plain(text).split(" ");
  let out = "";
  for (const w of words) {
    if ((out ? `${out} ${w}` : w).length > max) break;
    out = out ? `${out} ${w}` : w;
  }
  return out || plain(text).slice(0, max);
}

/** 자막을 읽을 시간(한 글자 약 0.14초)에 맞춘다. 틀의 길이를 넘으면 고르게 줄이고, 짧다고 늘리지는 않는다 (사진 한 장이 늘어지지 않게) */
export function paceScenes(kind: ReelKind, texts: readonly string[]): number[] {
  const { scene, seconds } = REEL_KINDS[kind];
  const [lo, hi] = scene;
  const clamp = (n: number) => Math.min(hi, Math.max(lo, n));
  const base = texts.map((t) => clamp(1.2 + plain(t).length * 0.14));
  const sum = base.reduce((a, b) => a + b, 0);
  const goal = Math.min(seconds[1] - ENDING_SECONDS, sum);
  return base.map((s) => round1(clamp((s * goal) / (sum || 1))));
}

export const planSeconds = (plan: Pick<ReelPlan, "scenes">) => round1(plan.scenes.reduce((n, s) => n + s.seconds, 0) + ENDING_SECONDS);

/** 시각 t 에 보이는 장면. 마지막 장면 뒤는 끝 장면(index = scenes.length) */
export function sceneAt(plan: Pick<ReelPlan, "scenes">, t: number): { index: number; local: number; seconds: number } {
  let start = 0;
  for (let i = 0; i < plan.scenes.length; i++) {
    const s = plan.scenes[i].seconds;
    if (t < start + s) return { index: i, local: Math.max(0, t - start), seconds: s };
    start += s;
  }
  return { index: plan.scenes.length, local: Math.max(0, t - start), seconds: ENDING_SECONDS };
}

const noticeLines = (notice: string) =>
  notice
    .replace(/([.!?])\s+/g, "$1\n")
    .split("\n")
    .map((l) => clean(l).replace(/[.]$/, ""))
    .filter(Boolean);

const infoLines = (order: ReelOrder) => industryRule(order.industry).info.flatMap((k) => (clean(order.info[k]) ? [`${INFO_LABEL[k]}: ${clean(order.info[k])}`] : []));

const tagOf = (text: string) => `#${plain(text).replace(/[^0-9A-Za-z가-힣_]/g, "")}`;

function tidyTags(tags: readonly string[], order: ReelOrder): string[] {
  const own = [tagOf(order.shop), ...industryRule(order.industry).label.split("·").map(tagOf)];
  return [...new Set([...tags.map(tagOf), ...own])].filter((t) => t.length > 1 && t.length <= 20).slice(0, POST_TAGS);
}

function postOf(first: string, body: readonly string[], order: ReelOrder, tags: readonly string[]): string {
  return [first, body.join("\n"), infoLines(order).join("\n"), tidyTags(tags, order).join(" ")].filter(Boolean).join("\n\n");
}

const endingOf = (order: ReelOrder) => {
  const key = industryRule(order.industry).info.find((k) => clean(order.info[k]));
  return key ? cut(`${INFO_LABEL[key]} ${clean(order.info[key])}`, ENDING_MAX) : "";
};

/** 글 AI 없이 적은 내용만으로 채운 기본 구성 */
export function draftPlan(order: ReelOrder): ReelPlan {
  const lines = noticeLines(order.notice);
  const title = cut(lines[0] || order.shop, TITLE_MAX);
  const rest = lines.slice(1);
  const texts = order.shots.map((shot, i) => clean(shot) || rest[i] || "");
  const pace = paceScenes(order.kind, texts);
  const scenes = texts.map((text, i) =>
    order.kind === "compare"
      ? { label: cut(text || String(i + 1), LABEL_MAX), caption: plain(text).length > LABEL_MAX ? cut(text, CAPTION_MAX) : "", seconds: pace[i] }
      : { label: "", caption: cut(text, CAPTION_MAX), seconds: pace[i] },
  );
  return { kind: order.kind, title, scenes, ending: endingOf(order), post: postOf(plain(title), (rest.length ? rest : lines).map(plain), order, []) };
}

/** 손님이 적지 않은 숫자 (장면 수를 세는 말은 괜찮다) */
export function strayNumbers(text: string, order: ReelOrder): string[] {
  const source = [order.notice, order.shop, ...Object.values(order.info), ...order.shots].join(" ").replace(/,/g, "");
  return (text.replace(/,/g, "").match(/\d+/g) ?? []).filter((n) => !source.includes(n) && Number(n) !== order.shots.length);
}

/** 글 AI 가 짠 구성을 다듬는다: 길이 · 장면 수 · 적지 않은 숫자 · 의료광고에 쓸 수 없는 말. 못 쓰는 줄은 비우거나 기본 구성으로 */
export function tidyPlan(raw: unknown, order: ReelOrder): ReelPlan {
  const base = draftPlan(order);
  if (!raw || typeof raw !== "object") return base;
  const o = raw as Record<string, unknown>;
  const medical = industryRule(order.industry).medical === true;
  const ok = (text: string) => Boolean(text) && !strayNumbers(text, order).length && !(medical && medicalAdWords(plain(text)).length);
  const take = (v: unknown, max: number, fallback = "") => {
    const text = clean(v);
    return ok(text) ? cut(text, max) : fallback;
  };
  const list = (v: unknown) => (Array.isArray(v) ? v : []);
  const rows = list(o.scenes).slice(0, order.shots.length) as Record<string, unknown>[];
  const labels = order.shots.map((_, i) => (order.kind === "compare" ? take(rows[i]?.label, LABEL_MAX, base.scenes[i].label) : ""));
  const captions = order.shots.map((_, i) => take(rows[i]?.caption, CAPTION_MAX, rows[i] ? "" : base.scenes[i].caption));
  const pace = paceScenes(order.kind, captions.map((c, i) => c || labels[i]));
  const first = take(o.first, POST_FIRST.max, cut(base.title, POST_FIRST.max));
  const body = list(o.body).map(clean).filter(ok);
  return {
    kind: order.kind,
    title: take(o.title, TITLE_MAX, base.title),
    scenes: order.shots.map((_, i) => ({ label: labels[i], caption: captions[i], seconds: pace[i] })),
    ending: take(o.ending, ENDING_MAX, base.ending),
    post: postOf(plain(first), body.map(plain), order, list(o.tags).map(clean).filter(ok)),
  };
}
