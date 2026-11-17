/**
 * 전체 렌더 시험의 밑그림 (2026-11-17 사용자 지시 "코드 배치 말고 우리도 렌더 형식으로 한번 가 보자").
 * 코드는 글자의 내용·자리·크기만 잡는 평평한 밑그림을 그리고, 이미지 AI 가 그 한 장 전체를 광고 이미지로 다시 그린다.
 * 정보는 일부러 적게: 머리글 · 큰 제목(두 줄까지) · 특징 두 줄 · 가격(정가는 가운데 줄) · 가게 이름. 가운데·오른쪽은 주인공 자리로 비워 둔다.
 * 순수 계산만 한다 (글자 너비는 measure 를 받음) — 화면(FullLab)이 캔버스에 그리고, 서버는 같은 글 목록으로 그림 속 글자를 대조한다.
 */

export type DraftInput = {
  shop: string;
  /** 작은 머리글 (선택) */
  label: string;
  /** 큰 제목. 줄바꿈으로 두 줄까지 */
  headline: string;
  /** 특징 (줄마다 하나, 두 줄까지) */
  points: string;
  /** 가격 (적은 그대로, 예: 21,900원) */
  price: string;
  /** 정가 (선택, 가운데 줄을 긋는다) */
  was: string;
};

export const DRAFT_SIZES = { "1:1": { width: 1080, height: 1080 }, "4:5": { width: 1080, height: 1350 } } as const;
export type DraftAspect = keyof typeof DRAFT_SIZES;

export type DraftPalette = { bg: string; ink: string; sub: string; accent: string; band: string; onBand: string };
export const DRAFT_PALETTES = {
  cream: { bg: "#f1e7d4", ink: "#2f3a22", sub: "#4c5a3a", accent: "#7a6a3a", band: "#26261f", onBand: "#ffffff" },
  sky: { bg: "#f4f8fd", ink: "#1f6fe0", sub: "#2b5fa8", accent: "#1f6fe0", band: "#1f6fe0", onBand: "#ffffff" },
  coral: { bg: "#ffe9de", ink: "#3a2018", sub: "#6b4334", accent: "#e8553a", band: "#3a2018", onBand: "#ffffff" },
  // 업종 예시용 (2026-11-17 콜라주 레퍼런스 8개). 머리글 알약은 흰 글자라 accent 는 짙게
  rose: { bg: "#fbecef", ink: "#b02a5b", sub: "#7c3550", accent: "#b02a5b", band: "#b02a5b", onBand: "#ffffff" },
  mocha: { bg: "#ede6de", ink: "#2a2522", sub: "#5a4d44", accent: "#8a6a52", band: "#2a2522", onBand: "#ffffff" },
  chicken: { bg: "#ffe9a8", ink: "#c8261a", sub: "#6e2a14", accent: "#c8261a", band: "#c8261a", onBand: "#ffffff" },
  sage: { bg: "#e6efe7", ink: "#2c5a47", sub: "#3d6655", accent: "#2c5a47", band: "#2c5a47", onBand: "#ffffff" },
  navy: { bg: "#eaf0fb", ink: "#1b2d6b", sub: "#33467e", accent: "#d9480f", band: "#1b2d6b", onBand: "#ffffff" },
  forest: { bg: "#f3efe6", ink: "#1f4d36", sub: "#3f5d4a", accent: "#b3261e", band: "#1f4d36", onBand: "#ffffff" },
  mint: { bg: "#e3f4f0", ink: "#17695b", sub: "#2b5a52", accent: "#e06a1b", band: "#17695b", onBand: "#ffffff" },
  berry: { bg: "#fdeceb", ink: "#c4243f", sub: "#7a2e3a", accent: "#c4243f", band: "#4a1f26", onBand: "#ffffff" },
} as const satisfies Record<string, DraftPalette>;
export type DraftPaletteId = keyof typeof DRAFT_PALETTES;

export const DRAFT_FONT = '"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

export type Measure = (text: string, size: number, weight: number) => number;
export type DraftOp =
  | { kind: "rect"; x: number; y: number; w: number; h: number; color: string; radius?: number }
  | { kind: "text"; text: string; x: number; y: number; size: number; weight: number; color: string; align: "left" | "right"; strike?: boolean };

const lines = (t: string, max: number) => t.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, max);

/** 밑그림에 들어가는 글 (서버가 그림 속 글자와 대조할 목록, 위에서 아래 순서) */
export function draftTexts(d: DraftInput): string[] {
  return [d.label.trim(), ...lines(d.headline, 2), ...lines(d.points, 2), d.was.trim(), d.price.trim(), d.shop.trim()].filter(Boolean);
}

/** 꼭 있어야 하는 칸 (없으면 그 칸 이름) */
export function draftMissing(d: DraftInput): string[] {
  const out: string[] = [];
  if (!d.shop.trim()) out.push("가게 이름");
  if (!lines(d.headline, 2).length) out.push("큰 제목");
  if (!d.price.trim()) out.push("가격");
  return out;
}

export function layoutDraft(d: DraftInput, aspect: DraftAspect, palette: DraftPalette, measure: Measure): { width: number; height: number; ops: DraftOp[] } {
  const { width: W, height: H } = DRAFT_SIZES[aspect];
  const pad = Math.round(W * 0.075);
  const inner = W - pad * 2;
  const ops: DraftOp[] = [{ kind: "rect", x: 0, y: 0, w: W, h: H, color: palette.bg }];
  let y = pad;

  // 머리글: 강조색 알약
  const label = d.label.trim();
  if (label) {
    const size = Math.round(W * 0.034);
    const w = Math.min(inner, measure(label, size, 700) + size * 1.6);
    const h = Math.round(size * 2);
    ops.push({ kind: "rect", x: pad, y, w, h, color: palette.accent, radius: h / 2 });
    ops.push({ kind: "text", text: label, x: pad + size * 0.8, y: y + h / 2, size, weight: 700, color: "#ffffff", align: "left" });
    y += h + Math.round(W * 0.035);
  }

  // 큰 제목: 가장 긴 줄이 안쪽 너비에 들어갈 때까지 줄인다
  const head = lines(d.headline, 2);
  let hs = Math.round(W * 0.125);
  while (hs > W * 0.06 && head.some((t) => measure(t, hs, 800) > inner)) hs -= 2;
  for (const t of head) {
    ops.push({ kind: "text", text: t, x: pad, y: y + hs * 0.6, size: hs, weight: 800, color: palette.ink, align: "left" });
    y += Math.round(hs * 1.18);
  }
  y += Math.round(W * 0.03);

  // 특징: 왼쪽 단 (오른쪽은 주인공 자리)
  const ps = Math.round(W * 0.042);
  for (const t of lines(d.points, 2)) {
    let size = ps;
    while (size > W * 0.028 && measure(t, size, 600) > inner * 0.62) size -= 1;
    ops.push({ kind: "text", text: t, x: pad, y: y + size * 0.6, size, weight: 600, color: palette.sub, align: "left" });
    y += Math.round(ps * 1.7);
  }

  // 아래 띠: 왼쪽 가게 이름, 오른쪽 가격 (정가는 가격 왼쪽에 가운데 줄)
  const bandH = Math.round(H * 0.15);
  const by = H - bandH;
  ops.push({ kind: "rect", x: 0, y: by, w: W, h: bandH, color: palette.band });
  const price = d.price.trim();
  const was = d.was.trim();
  const shop = d.shop.trim();
  let prs = Math.round(W * 0.095);
  const ws = Math.round(W * 0.042);
  const ss = Math.round(W * 0.036);
  const need = () => measure(price, prs, 800) + (was ? measure(was, ws, 500) + ws : 0) + measure(shop, ss, 600) + pad;
  while (prs > W * 0.05 && need() > inner) prs -= 2;
  const cy = by + bandH / 2;
  if (price) ops.push({ kind: "text", text: price, x: W - pad, y: cy, size: prs, weight: 800, color: palette.onBand, align: "right" });
  if (was) ops.push({ kind: "text", text: was, x: W - pad - measure(price, prs, 800) - ws, y: cy + prs * 0.12, size: ws, weight: 500, color: palette.onBand, align: "right", strike: true });
  if (shop) ops.push({ kind: "text", text: shop, x: pad, y: cy, size: ss, weight: 600, color: palette.onBand, align: "left" });

  return { width: W, height: H, ops };
}
