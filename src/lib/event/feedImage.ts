import { CHANNELS } from "@/config/channels";
import type { EventFacts } from "./schema";

/**
 * ③-2 피드 이미지 "글자·색 틀" 배치 계산 (2026-11-13). 그리기는 components/event/FeedImage.tsx (브라우저 Canvas).
 * 순수 계산이라 글자 폭 재는 함수(measure)를 받아 테스트에서도 같은 배치를 확인한다.
 *
 * - 큰 문구 = 세트 기획의 imageHeadline (AI, 숫자·가게 이름 없음)
 * - 가게 이름·시술 이름·가격·할인·기간 = facts(입력값 표기) 그대로. AI 를 거치지 않으므로 숫자가 틀릴 일이 없다
 * - 구성: 위 = 가게 이름 · 큰 문구 · 짧은 선 / 아래 = 시술별 가격 줄 · 기간. 넘치면 글자를 줄이고, 그래도 넘치면 큰 문구를 줄인다
 * - 사진이 없을 때·AI 사진이 실패할 때도 이 틀을 쓴다 (③-4)
 */

export const FEED_SIZE = { width: CHANNELS.ig_feed.image!.width, height: CHANNELS.ig_feed.image!.height };

export const FEED_FONT = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

/** 색 조합 (뷰티샵에 맞춘 차분한 세 가지, 행사마다 하나로 정해짐). 이미지 안 색은 디자인 내용물이라 DESIGN.md 색 규칙 대상이 아니다 */
export type FeedPalette = { id: string; bg: string; ink: string; sub: string; accent: string; line: string };
export const FEED_PALETTES: FeedPalette[] = [
  { id: "cream", bg: "#F6F1EA", ink: "#222222", sub: "#5E5750", accent: "#9C3F15", line: "#DCD2C5" },
  { id: "rose", bg: "#F4E4E1", ink: "#2B2224", sub: "#6B5759", accent: "#9A3446", line: "#E0C7C3" },
  { id: "forest", bg: "#23362E", ink: "#F6F1EA", sub: "#C7D2CB", accent: "#E8C79C", line: "#41574C" },
];

/** 같은 행사는 늘 같은 색 (행사 id 로 고름) */
export function paletteFor(seed: string): FeedPalette {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return FEED_PALETTES[h % FEED_PALETTES.length];
}

export type Measure = (text: string, size: number, weight: number) => number;

export type TextOp = {
  kind: "text";
  text: string;
  /** align left 면 왼쪽 끝, right 면 오른쪽 끝 */
  x: number;
  /** 글자 칸 위쪽 (textBaseline top) */
  y: number;
  size: number;
  weight: number;
  color: string;
  align: "left" | "right";
  /** 잰 글자 폭 (테스트·가운데선용) */
  width: number;
  strike?: boolean;
  /** 가격·숫자 */
  tabular?: boolean;
};
export type RectOp = { kind: "rect"; x: number; y: number; w: number; h: number; color: string };
export type FeedOp = TextOp | RectOp;

export const FEED_PAD = 96;
const LINE = 1.25;

/** 큰 문구를 두 줄 이하로: 띄어쓰기 기준으로 두 줄 폭이 가장 비슷하게, 띄어쓰기가 없고 길면 가운데서 나눔 */
export function splitHeadline(text: string, measure: Measure, size: number, maxWidth: number): string[] {
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) return [];
  if (measure(t, size, 800) <= maxWidth) return [t];
  const words = t.split(" ");
  if (words.length > 1) {
    let best: string[] = [t];
    let bestScore = Infinity;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(" ");
      const b = words.slice(i).join(" ");
      const score = Math.max(measure(a, size, 800), measure(b, size, 800));
      if (score < bestScore) {
        bestScore = score;
        best = [a, b];
      }
    }
    return best;
  }
  const chars = Array.from(t);
  if (chars.length < 6) return [t];
  const mid = Math.ceil(chars.length / 2);
  return [chars.slice(0, mid).join(""), chars.slice(mid).join("")];
}

/** 한 줄에 들어가도록 글자 크기를 줄임 (min 아래로는 안 줄임) */
function fitSize(text: string, measure: Measure, size: number, weight: number, maxWidth: number, min: number): number {
  let s = size;
  while (s > min && measure(text, s, weight) > maxWidth) s -= 2;
  return s;
}

/** min 크기에서도 넘치면 끝을 "…"로 자름 (가게 이름·시술 이름은 입력 상한이 30자라 거의 없음) */
function clip(text: string, measure: Measure, size: number, weight: number, maxWidth: number): string {
  if (measure(text, size, weight) <= maxWidth) return text;
  const chars = Array.from(text);
  while (chars.length > 1 && measure(chars.join("") + "…", size, weight) > maxWidth) chars.pop();
  return chars.join("") + "…";
}

type PriceRow = { name: string; eventPrice: string; regularPrice: string | null; discount: string | null };

/** 아래 묶음(가격 줄들 + 기간)을 scale 배율로 짠다. 위쪽 y 는 0 기준, 높이를 함께 돌려줌 */
function layoutBottom(rows: PriceRow[], period: string, p: FeedPalette, measure: Measure, scale: number, W: number) {
  const ops: FeedOp[] = [];
  const inner = W - FEED_PAD * 2;
  const right = W - FEED_PAD;
  let y = 0;
  const nameMax = Math.round(42 * scale);
  const priceMax = Math.round(76 * scale);
  const smallMax = Math.round(34 * scale);
  const gap = Math.round(32 * scale);
  for (const [i, r] of rows.entries()) {
    // 줄 위 가는 선
    ops.push({ kind: "rect", x: FEED_PAD, y, w: inner, h: 2, color: p.line });
    y += gap;
    const nSize = fitSize(r.name, measure, nameMax, 600, inner, Math.round(30 * scale));
    const name = clip(r.name, measure, nSize, 600, inner);
    ops.push({ kind: "text", text: name, x: FEED_PAD, y, size: nSize, weight: 600, color: p.ink, align: "left", width: measure(name, nSize, 600) });
    y += Math.round(nSize * LINE) + Math.round(8 * scale);
    // 가격 줄: 왼쪽 = 정가(가운데선)·할인, 오른쪽 = 행사가 크게
    const pSize = priceMax;
    const pW = measure(r.eventPrice, pSize, 800);
    const priceTop = y;
    ops.push({ kind: "text", text: r.eventPrice, x: right, y: priceTop, size: pSize, weight: 800, color: p.accent, align: "right", width: pW, tabular: true });
    const leftRoom = inner - pW - Math.round(24 * scale);
    let lx = FEED_PAD;
    const sTop = priceTop + Math.round((pSize - smallMax) * 0.62);
    if (r.regularPrice) {
      const w = measure(r.regularPrice, smallMax, 500);
      if (w <= leftRoom) {
        ops.push({ kind: "text", text: r.regularPrice, x: lx, y: sTop, size: smallMax, weight: 500, color: p.sub, align: "left", width: w, strike: true, tabular: true });
        lx += w + Math.round(16 * scale);
      }
    }
    if (r.discount) {
      const w = measure(r.discount, smallMax, 700);
      if (lx + w - FEED_PAD <= leftRoom) {
        ops.push({ kind: "text", text: r.discount, x: lx, y: sTop, size: smallMax, weight: 700, color: p.accent, align: "left", width: w, tabular: true });
      }
    }
    y += Math.round(pSize * 1.15);
    if (i === rows.length - 1) y += gap;
  }
  ops.push({ kind: "rect", x: FEED_PAD, y, w: inner, h: 2, color: p.line });
  y += Math.round(28 * scale);
  const perSize = fitSize(period, measure, smallMax, 500, inner, Math.round(26 * scale));
  const per = clip(period, measure, perSize, 500, inner);
  ops.push({ kind: "text", text: per, x: FEED_PAD, y, size: perSize, weight: 500, color: p.sub, align: "left", width: measure(per, perSize, 500), tabular: true });
  y += Math.round(perSize * LINE);
  return { ops, height: y };
}

/** 위 묶음(가게 이름 · 큰 문구 · 짧은 선) */
function layoutTop(storeName: string, headline: string, p: FeedPalette, measure: Measure, headMax: number, W: number) {
  const ops: FeedOp[] = [];
  const inner = W - FEED_PAD * 2;
  let y = FEED_PAD;
  const sSize = fitSize(storeName, measure, 36, 600, inner, 26);
  const store = clip(storeName, measure, sSize, 600, inner);
  ops.push({ kind: "text", text: store, x: FEED_PAD, y, size: sSize, weight: 600, color: p.sub, align: "left", width: measure(store, sSize, 600) });
  y += Math.round(sSize * LINE) + 56;
  if (headline.trim()) {
    // 두 줄로 나눈 뒤 가장 긴 줄이 들어가는 크기까지 줄임
    let size = headMax;
    let lines = splitHeadline(headline, measure, size, inner);
    while (size > 64 && lines.some((l) => measure(l, size, 800) > inner)) {
      size -= 4;
      lines = splitHeadline(headline, measure, size, inner);
    }
    lines = lines.map((l) => clip(l, measure, size, 800, inner));
    for (const l of lines) {
      ops.push({ kind: "text", text: l, x: FEED_PAD, y, size, weight: 800, color: p.ink, align: "left", width: measure(l, size, 800) });
      y += Math.round(size * LINE);
    }
    y += 40;
  }
  ops.push({ kind: "rect", x: FEED_PAD, y, w: 96, h: 6, color: p.accent });
  y += 6;
  return { ops, bottom: y };
}

export type FeedLayout = { width: number; height: number; palette: FeedPalette; ops: FeedOp[] };

/**
 * 피드 이미지 배치. 위 묶음은 위에서부터, 아래 묶음은 바닥(여백 FEED_PAD)에 붙인다.
 * 둘 사이가 MIN_GAP 보다 좁으면 아래 묶음 → 큰 문구 순으로 줄인다.
 */
export function layoutFeedImage(input: { facts: Pick<EventFacts, "storeName" | "treatments" | "period">; headline: string; palette: FeedPalette; measure: Measure }): FeedLayout {
  const { facts, headline, palette: p, measure } = input;
  const { width: W, height: H } = FEED_SIZE;
  const MIN_GAP = 64;
  const rows: PriceRow[] = facts.treatments.map((t) => ({ name: t.name, eventPrice: t.eventPrice, regularPrice: t.regularPrice, discount: t.discount }));
  let headMax = 148;
  let scale = rows.length >= 3 ? 0.9 : 1;
  for (let tries = 0; tries < 40; tries++) {
    const top = layoutTop(facts.storeName, headline, p, measure, headMax, W);
    const bottom = layoutBottom(rows, facts.period, p, measure, scale, W);
    const bottomTop = H - FEED_PAD - bottom.height;
    if (bottomTop - top.bottom >= MIN_GAP || (scale <= 0.7 && headMax <= 72)) {
      const shifted = bottom.ops.map((o) => ({ ...o, y: o.y + bottomTop }));
      return { width: W, height: H, palette: p, ops: [...top.ops, ...shifted] };
    }
    if (scale > 0.7) scale = Math.max(0.7, scale - 0.05);
    else headMax = Math.max(72, headMax - 8);
  }
  // 위 반복 안에서 늘 돌려주므로 여기까지 오지 않음
  throw new Error("feed layout");
}

/** 파일 이름 (가게 이름 + 날짜 없이, 휴대폰 저장용) */
export function feedFileName(storeName: string): string {
  const safe = storeName.replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 30) || "promo";
  return `${safe}_인스타피드.png`;
}

/* ───────── 마무리 렌더 글자 대조 (서버 lib/event/feedRender.ts 가 씀, 순수 계산) ───────── */

/** 이미지에 들어간 글 (마무리 렌더 뒤에도 그대로 있어야 하는 것): 가게 이름 · 큰 문구 · 시술 이름 · 정가 · 할인 · 행사가 · 기간 */
export function feedTexts(facts: Pick<EventFacts, "storeName" | "treatments" | "period">, headline: string): string[] {
  const out = [facts.storeName, headline.trim()];
  for (const t of facts.treatments) out.push(t.name, ...(t.regularPrice ? [t.regularPrice] : []), ...(t.discount ? [t.discount] : []), t.eventPrice);
  out.push(facts.period);
  return out.filter(Boolean);
}

const norm = (t: string) => t.normalize("NFC").replace(/\s+/g, "");
const numbersIn = (t: string) => (t.match(/\d[\d,]*/g) ?? []).map((n) => n.replace(/,/g, ""));

/**
 * 받은 그림에서 읽은 글(seen)이 맞는지: 넣은 글이 모두 그대로 있고(띄어쓰기·줄 나눔은 안 봄),
 * 넣지 않은 숫자가 새로 생기지 않았는지 (AI 가 가격·할인율을 지어내 그리는 것 막기)
 */
export function feedTextsMatch(expected: string[], seen: string[]): { ok: boolean; missing: string[]; extraNumbers: string[] } {
  const lines = seen.map(norm);
  const joined = lines.join("");
  const missing = expected.filter((e) => {
    const n = norm(e);
    return n && !lines.some((l) => l.includes(n)) && !joined.includes(n);
  });
  const allowed = new Set(expected.flatMap(numbersIn));
  const extraNumbers = [...new Set(seen.flatMap(numbersIn))].filter((n) => !allowed.has(n));
  return { ok: missing.length === 0 && extraNumbers.length === 0, missing, extraNumbers };
}
