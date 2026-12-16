import { ENDING_SECONDS } from "./refs";
import type { ReelPlan } from "./plan";

/**
 * 편집 계획: 무엇을 · 어느 구간을 · 왜 보여 주는지. 그리는 코드(drawReel)는 여기 적힌 것만 그린다.
 * 자막 없는 컷, 움직임 없는 컷, 쓰지 않은 원본, 따로 만든 끝 장면이 없는 영상이 모두 된다.
 */
export const W = 1080;
export const H = 1920;
export const FPS = 30;

/** 원본 안의 자리 (0~1) */
export type Box = { x0: number; y0: number; x1: number; y1: number };
export type Frame = {
  /** fill = 화면을 꽉 채움, whole = 가로 사진을 자르지 않고 넓게, band = 가운데 띠 */
  view: "fill" | "whole" | "band";
  /** 화면 가운데에 올 원본의 자리 */
  x: number;
  y: number;
  /** 1 = 꼭 맞게, 클수록 가까이 */
  zoom: number;
};
/** 홍보 정보에서 온 글이면 그 칸 이름 (정보를 고치면 같이 바뀐다) */
export type FactKey = "shop" | "product" | "headline" | "price" | "until" | "action";
/** 자막 글꼴. 적지 않았으면 고딕 */
export const TEXT_FONTS = { gothic: "고딕", serif: "명조", round: "둥근 고딕" } as const;
export type TextFont = keyof typeof TEXT_FONTS;
export type CutText = {
  text: string;
  fact?: FactKey;
  size: "huge" | "big" | "mid" | "small";
  font?: TextFont;
  place: "top" | "center" | "bottom";
  look: "plain" | "shade" | "outline" | "box";
  ink: "light" | "dark" | "accent";
  /** 컷 안에서 나타나고 사라지는 초. to 가 null 이면 컷 끝까지 */
  from: number;
  to: number | null;
};
export type Tone = { light: number; warm: number };
/** 시각에 고정한 자막. 장면 여럿에 걸쳐도 된다 (장면에 연결한 자막은 Cut.texts) */
export type Line = Omit<CutText, "from" | "to"> & { id: string; start: number; seconds: number };
/** tie = 연결한 장면. 있으면 start 는 그 장면이 시작하고 지난 초, 없으면 영상의 시각 */
type Tied = { id: string; start: number; seconds: number; tie?: string };
/** 소리는 그대로 두고 화면만 잠시 덮는 사진 · 영상 */
export type Over = Tied & { source: string; from: number; frame: Frame; tone?: Tone };
/** 장면의 화면과 따로 가는 소리. own = 화면을 바꾸기 전 그 장면의 소리 (장면 길이를 따라간다) */
export type Sound = Tied & { source: string; from: number; volume: number; name?: string; own?: boolean };
/** 따로 고르고 잠그는 줄 */
export const LANES = { over: "덮는 화면", film: "영상", text: "자막", sound: "소리", music: "음악" } as const;
export type Lane = keyof typeof LANES;
export type Cut = {
  id: string;
  source: string;
  /** 원본에서 쓰기 시작하는 초 (사진은 0) */
  from: number;
  seconds: number;
  frame: Frame;
  motion: "none" | "in" | "out";
  texts: CutText[];
  /** 찍힌 소리 크기 0~1 */
  volume: number;
  dim?: number;
  /** 밝기 · 색온도 보정 -1~1 (없으면 원본 그대로) */
  tone?: Tone;
  /** 같은 장면을 일부러 다시 쓴다 (겹침 안내를 하지 않음) */
  again?: boolean;
  reason: string;
  next: string;
  /** 같은 역할을 한 참고 영상의 순간 */
  like?: { ref: string; at: number };
};
export type EditPlan = {
  id: string;
  name: string;
  /** 누구에게 먼저 보여 줄 안인지 */
  who: string;
  /** 이 영상이 풀어 줄 손님의 궁금한 점 (없으면 빈 글) */
  question: string;
  why: string;
  cuts: Cut[];
  lines?: Line[];
  overs?: Over[];
  sounds?: Sound[];
  /** 잠근 줄. 다른 줄을 고쳐도 내용과 시각이 바뀌지 않는다 */
  locks?: Lane[];
  /** 쓰지 않은 원본과 이유 */
  unused: { source: string; why: string }[];
  notes: string[];
  /** 담당자가 영상에서 뺀 정보. 저절로 다시 넣지 않는다 */
  dropped?: FactKey[];
};

export const round1 = (n: number) => Math.round(n * 10) / 10;
/** 편집하는 시각은 모두 프레임에 맞춘다 (예전에 저장한 0.1초 눈금은 3프레임이라 그대로 맞는다) */
export const onFrame = (n: number) => Math.round(n * FPS) / FPS;
/** 화면에 적는 초 */
export const sec = (n: number) => String(Math.round(n * 100) / 100);
/** 0.1초 눈금에서 넘지 않게 · 모자라지 않게 */
export const floor1 = (n: number) => Math.floor(n * 10 + 1e-6) / 10;
export const ceil1 = (n: number) => Math.max(0, Math.ceil(n * 10 - 1e-6) / 10);
/**
 * 컷이 시작하고 local 초 뒤에 보일 원본의 시각. 타임라인 그림 · 미리 보기 · 저장이 모두 이 값만 쓴다.
 * 프레임이 바뀌는 때에 꼭 맞추면 앞 프레임이 나올 수 있어 조금 안쪽을 보고, 마지막 프레임은 넘지 않는다.
 */
export const sourceAt = (from: number, local: number, length: number) => Math.max(0, Math.min(from + local + 0.004, length - 0.02));
export const editSeconds = (e: Pick<EditPlan, "cuts">) => onFrame(e.cuts.reduce((n, c) => n + c.seconds, 0));
export const cutStart = (e: Pick<EditPlan, "cuts">, index: number) => onFrame(e.cuts.slice(0, index).reduce((n, c) => n + c.seconds, 0));

/** 시각 t 의 컷. 끝을 넘으면 마지막 컷의 마지막 화면 */
export function cutAt(e: Pick<EditPlan, "cuts">, t: number): { index: number; local: number } {
  let start = 0;
  for (let i = 0; i < e.cuts.length; i++) {
    const s = e.cuts[i].seconds;
    if (t < start + s - 1e-6 || i === e.cuts.length - 1) return { index: i, local: Math.min(s, Math.max(0, t - start)) };
    start += s;
  }
  return { index: -1, local: 0 };
}

export const textOn = (c: Pick<Cut, "seconds">, x: CutText, local: number) => local >= x.from && local < (x.to ?? c.seconds + 1);

/** 화면에 놓인 사진의 자리: x · y · w · h = 사진 전체, top · height = 보이는 세로 구간 */
export type Placed = { x: number; y: number; w: number; h: number; top: number; height: number };
const WHOLE = { top: 230, max: 1000 };
const BAND = { top: 560, height: 760 };
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function place(frame: Frame, mw: number, mh: number, push = 1): Placed {
  const z = Math.max(1, frame.zoom) * push;
  const s = frame.view === "whole" ? (W / mw) * z : Math.max(W / mw, (frame.view === "band" ? BAND.height : H) / mh) * z;
  const [w, h] = [mw * s, mh * s];
  const top = frame.view === "fill" ? 0 : frame.view === "whole" ? WHOLE.top : BAND.top;
  const height = frame.view === "fill" ? H : frame.view === "whole" ? Math.min(WHOLE.max, h) : BAND.height;
  return { x: clamp(W / 2 - frame.x * w, W - w, 0), y: clamp(top + height / 2 - frame.y * h, top + height - h, top), w, h, top, height };
}

/** 원본의 자리가 화면 어디에 놓이는지 (px) */
export const boxOn = (p: Placed, b: Box): Box => ({ x0: p.x + b.x0 * p.w, y0: p.y + b.y0 * p.h, x1: p.x + b.x1 * p.w, y1: p.y + b.y1 * p.h });

/**
 * 예전 틀(고정 제목 · 장면마다 자막 · 느린 확대 · 어두운 끝 장면)을 편집 계획으로 옮긴다.
 * 예전 화면은 이 함수만 거쳐 같은 모양으로 나온다 — 새 편집안은 이 값을 쓰지 않는다.
 */
export function templateEdit(plan: ReelPlan, shop: string, sources: readonly { id: string; from: number }[]): EditPlan {
  const info = plan.kind === "info";
  const always = { from: 0, to: null };
  const title: CutText = { text: plan.title, size: plan.kind === "compare" ? "mid" : "big", place: "top", look: info ? "plain" : plan.kind === "compare" ? "box" : "outline", ink: "light", ...always };
  const cuts = plan.scenes.map((s, i): Cut => ({
    id: `scene-${i}`,
    source: sources[i]?.id ?? "",
    from: sources[i]?.from ?? 0,
    seconds: s.seconds,
    frame: { view: info ? "band" : "fill", x: 0.5, y: 0.5, zoom: 1 },
    motion: i % 2 ? "out" : "in",
    texts: [
      ...(plan.title ? [title] : []),
      ...(plan.kind === "compare" && s.label ? [{ text: s.label, size: "huge", place: "top", look: "outline", ink: "accent", ...always } as const] : []),
      ...(s.caption ? [{ text: s.caption, size: "mid", place: "bottom", look: info ? "plain" : plan.kind === "compare" ? "box" : "outline", ink: "light", ...always } as const] : []),
    ],
    volume: 0,
    reason: "올린 차례",
    next: "",
  }));
  const last = cuts[cuts.length - 1];
  if (last) {
    const texts: CutText[] = [{ text: shop, size: "huge", place: "center", look: "plain", ink: "light", ...always }];
    if (plan.ending) texts.push({ text: plan.ending, size: "mid", place: "center", look: "plain", ink: "accent", ...always });
    cuts.push({ ...last, id: "ending", from: last.from + last.seconds, seconds: ENDING_SECONDS, frame: { ...last.frame, view: "fill" }, motion: "none", texts: texts.filter((t) => t.text), dim: 0.56, reason: "끝 장면" });
  }
  return { id: "template", name: "고정 틀", who: "", question: "", why: "", cuts, unused: [], notes: [] };
}

function spanOf(c: Cut, length: number): string {
  if (!length) return "사진";
  const end = Math.min(length, c.from + c.seconds);
  return `원본 ${round1(c.from)}~${round1(end)}초${c.from + c.seconds > length + 0.05 ? " · 마지막 화면 유지" : ""}`;
}

/** 담당자가 읽는 타임라인 한 줄씩 */
export function editRows(e: EditPlan, nameOf: (id: string) => string, lengthOf: (id: string) => number = () => 0): { time: string; source: string; span: string; text: string; reason: string; next: string }[] {
  return e.cuts.map((c, i) => {
    const at = cutStart(e, i);
    const texts = c.texts.map((x) => `${x.text}${x.from > 0 || x.to !== null ? ` (${round1(at + x.from)}~${round1(at + (x.to ?? c.seconds))}초)` : ""}`);
    return { time: `${at}~${round1(at + c.seconds)}초`, source: nameOf(c.source), span: spanOf(c, lengthOf(c.source)), text: texts.join(" / ") || "자막 없음", reason: c.reason, next: c.next };
  });
}
