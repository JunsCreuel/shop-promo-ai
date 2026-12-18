import { H, W, boxOn, place, type Box, type Cut, type CutText, type Frame } from "./edit";

/** 원본이 보여 주는 것의 종류 */
export const ROLES = { inside: "속 · 단면", whole: "전체 모습", action: "동작 · 과정", detail: "가까운 모습", place: "가게 · 공간", sign: "가격표 · 안내" } as const;
export type Role = keyof typeof ROLES;
/** 편집안 이름에 쓰는 짧은 말 */
export const ROLE_SHORT: Record<Role, string> = { inside: "단면", whole: "완성 모습", action: "만드는 과정", detail: "가까운 모습", place: "매장", sign: "안내판" };
export const ROLE_IDS = Object.keys(ROLES) as Role[];

/** 영상 속 한 순간. role 이 있으면 그 순간만 따로 보여 주는 것 (긴 영상 한 편에 여러 장면) */
export type Moment = { at: number; kind: "change" | "reveal" | "sound"; note: string; role?: Role };
export const MOMENTS = { change: "변화", reveal: "핵심 장면", sound: "소리" } as const;
/** 그 순간의 화면을 잰 값. sharp · light · shake 는 0~1, print 는 닮은 화면을 찾는 데 쓰는 밝기 그림 */
export type Look = { at: number; sharp: number; light: number; shake: number; print: number[]; /** 이 장면의 밝기 지도와 대상 자리 (자막 · 구도를 고를 때) */ grid?: Grid; subject?: Box; point?: Box };
/** 밝기(0~255)와 복잡한 정도(0~1)를 칸마다 잰 것 */
export type Grid = { cols: number; rows: number; luma: number[]; busy: number[] };

export type Source = {
  /** 파일 이름 = 원본 ID */
  id: string;
  name: string;
  kind: "photo" | "video";
  width: number;
  height: number;
  length: number;
  thumb: string;
  role: Role;
  /** 무엇이 보이는지 */
  shows: string;
  /** 이 장면이 풀어 주는 손님의 궁금한 점 */
  ask: string;
  /** 화면에 붙일 짧은 답 */
  say: string;
  subject: Box;
  /** 글자로 가리면 안 되는 자리 */
  point: Box;
  grid: Grid;
  /** 가장자리 색 (가로 사진을 넓게 보일 때 바탕) */
  tone: string;
  moments: Moment[];
  /** 원본 안에서 화면이 한 번에 바뀌는 때 (이어 붙인 영상). 없으면 아직 재지 않음 */
  cuts?: number[];
  /** 장면마다 잰 선명함 · 밝기 · 흔들림 */
  looks?: Look[];
  /** 단색뿐인 구간. 빼지 않고 담당자에게 알린다 */
  blank?: [number, number][];
  /** 동영상인데 거의 움직이지 않음 */
  still: boolean;
  hasSound: boolean;
  /** 이번 홍보에서 쓰지 않기로 한 자료. 파일은 그대로 둔다 */
  off?: boolean;
  /** 담당자가 직접 고친 칸. 자동 분석이 덮어쓰지 않는다 */
  hand?: HandKey[];
  /** 자동 분석을 받은 때. 있으면 [자동으로 만들기]가 다시 분석하지 않는다 */
  looked?: string;
};
const HAND = ["role", "shows", "ask", "say", "subject", "point", "moments"] as const;
export type HandKey = (typeof HAND)[number];
/** 담당자가 고친 값을 넣고 그 칸을 지킨다 */
export const byHand = (s: Source, part: Partial<Source>): Source => ({ ...s, ...part, hand: [...new Set([...(s.hand ?? []), ...HAND.filter((k) => k in part)])] });

/** 그 시각의 장면에서 잰 밝기 지도 · 대상 자리로 바꾼 원본. 담당자가 고친 자리는 그대로 */
export function seenAt<T extends Source>(s: T, at: number): T {
  const l = (s.looks ?? []).filter((x) => x.at <= at + 0.15).pop();
  if (!l?.grid) return s;
  const mine = (k: HandKey) => s.hand?.includes(k);
  return { ...s, grid: l.grid, subject: (!mine("subject") && l.subject) || s.subject, point: (!mine("point") && l.point) || s.point };
}

export const CENTER_BOX: Box = { x0: 0.15, y0: 0.15, x1: 0.85, y1: 0.85 };

/** 자동 제안 없이 자료를 차례로 놓기만 한 장면 (자막 없음) */
export const plainCut = (s: Source): Cut => ({ id: crypto.randomUUID(), source: s.id, from: 0, seconds: s.kind === "video" ? Math.min(3, Math.floor(s.length * 10) / 10) : 2, frame: frameFor(s, "whole"), motion: "none", texts: [], volume: s.hasSound ? 1 : 0, reason: "직접 넣은 장면", next: "" });

/** 원본을 대상에 맞춰 담는 구도. 가로 사진의 전체 모습은 자르지 않고 넓게 */
export function frameFor(s: Source, want: "whole" | "close"): Frame {
  const box = want === "close" ? s.point : s.subject;
  const [x, y] = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
  if (want === "whole" && s.width / s.height > 0.95) return { view: "whole", x, y, zoom: Math.min(1.6, Math.max(1, 0.95 / (s.subject.x1 - s.subject.x0))) };
  return { view: "fill", x, y, zoom: 1 };
}

const linear = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
/** 회색 밝기끼리의 대비 */
export const contrast = (a: number, b: number) => (Math.max(linear(a), linear(b)) + 0.05) / (Math.min(linear(a), linear(b)) + 0.05);
export const hexLuma = (hex: string) => [1, 3, 5].reduce((n, i, k) => n + parseInt(hex.slice(i, i + 2), 16) * [0.299, 0.587, 0.114][k], 0);

const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
const area = (b: Box) => Math.max(1, (b.x1 - b.x0) * (b.y1 - b.y0));

/** 앱 단추에 가리지 않는 글자 자리 (위 250 ~ 아래 1500, 좌우 120) */
export const SAFE = { top: 250, bottom: 1500, side: 120 } as const;

export type Spot = Pick<CutText, "place" | "look" | "ink"> & { covers: number };
/** 높이 tall 만큼의 글을 놓을 자리와 글자색. 중요한 자리를 덜 가리고 덜 복잡한 쪽 */
export function spotFor(s: Source, frame: Frame, tall: number): Spot {
  if (frame.view !== "fill") return { place: "bottom", look: "plain", ink: contrast(255, hexLuma(s.tone)) >= 4.5 ? "light" : "dark", covers: 0 };
  const p = place(frame, s.width, s.height);
  const at = (where: "top" | "bottom"): Spot & { cost: number } => {
    const rect: Box = { x0: SAFE.side, x1: W - SAFE.side, y0: where === "top" ? SAFE.top : SAFE.bottom - tall, y1: where === "top" ? SAFE.top + tall : SAFE.bottom };
    const cells = s.grid.luma.flatMap((luma, i) => {
      const [c, r] = [i % s.grid.cols, Math.floor(i / s.grid.cols)];
      const cell = boxOn(p, { x0: c / s.grid.cols, x1: (c + 1) / s.grid.cols, y0: r / s.grid.rows, y1: (r + 1) / s.grid.rows });
      return overlap(cell, rect) ? [{ luma, busy: s.grid.busy[i] }] : [];
    });
    const busy = cells.reduce((n, c) => n + c.busy, 0) / (cells.length || 1);
    const worst = (ink: number) => Math.min(...cells.map((c) => contrast(ink, c.luma)), 21);
    const covers = overlap(boxOn(p, s.point), rect) / area(rect);
    const calm = busy < 0.08;
    const [look, ink] = calm && worst(255) >= 4.5 ? (["plain", "light"] as const) : calm && worst(17) >= 7 ? (["plain", "dark"] as const) : (["shade", "light"] as const);
    return { place: where, look, ink, covers, cost: covers * 10 + (overlap(boxOn(p, s.subject), rect) / area(rect)) * 1.5 + busy };
  };
  const [top, bottom] = [at("top"), at("bottom")];
  const { cost: _cost, ...spot } = bottom.cost <= top.cost ? bottom : top;
  return spot;
}

/** 화면 높이 밖으로 나간 자리는 없는지 (시험용) */
export const inside = (b: Box) => b.y0 >= 0 && b.y1 <= H;
