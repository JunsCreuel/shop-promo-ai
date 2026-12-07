import type { SizeTarget } from "./agent/resultPlan";

/**
 * 시안 위 글자 미리보기 (코드로만 그려 0원) — 디테일 수정 대화 카드(SizePreview)와 시안을 누르면 고르는 카드(PosterTap)가 같이 쓴다.
 * 2026-12-07 대표 "몇 폰트를 썼을 때 화면에 이 정도로 적용될 것이다를 미리보기로" → "클릭하면 폰트나 글자 크기 위치를 쉽게 바꿀 수 있게" (B안).
 * 그림 AI 가 다시 그리므로 실제 결과는 이 크기 · 자리 언저리.
 */

/** 미리보기 글꼴 (사이트에 있는 글꼴만 — 미리보기와 다시 그리기 말이 같은 것을 가리키게) */
export type FontId = "gothic" | "heavy" | "serif" | "round";
export const FONTS: Record<FontId, { name: string; css: string; weight: number; say: string }> = {
  gothic: { name: "고딕", css: "Pretendard, sans-serif", weight: 700, say: "깔끔한 고딕체(산세리프, 굵게)" },
  heavy: { name: "굵은 고딕", css: "NanumSquareNeo, sans-serif", weight: 900, say: "아주 두꺼운 고딕체(헤비 산세리프)" },
  serif: { name: "명조", css: "MaruBuri, serif", weight: 700, say: "굵은 명조체(세리프)" },
  round: { name: "둥근 고딕", css: "var(--font-gmarket), sans-serif", weight: 700, say: "모서리가 둥근 굵은 고딕체" },
};
export const FONT_IDS = Object.keys(FONTS) as FontId[];

export type Nat = { w: number; h: number };
/** px = 글자 높이 (그림 픽셀) · font · at = 글 가운데를 옮긴 자리 (그림 픽셀) */
export type Tweak = { px: number | null; font: FontId | null; at: [number, number] | null };
export const NO_TWEAK: Tweak = { px: null, font: null, at: null };
export const tweaked = (t: Tweak) => Boolean(t.px || t.font || t.at);

/** 지금 글자 높이 (그림 픽셀) */
export function nowPx(t: SizeTarget, nat: Nat): number {
  // 상자 = 글자 수 × 글자 크기를 몇 줄로 접은 것 → 글자 크기 L ≈ √(너비 × 높이 ÷ (1.2 × 글자 수)) (한글은 거의 정사각, 줄 간격 1.2)
  // (2026-12-07 실서버: 두 줄로 접힌 가게 이름을 164px → 50px 로 잘못 셈)
  const bw = (t.box[2] / 100) * nat.w;
  const bh = (t.box[3] / 100) * nat.h;
  const len = Math.max(1, t.text.replace(/\s/g, "").length);
  return Math.max(8, Math.round(Math.min(bh * 0.85, Math.sqrt((bw * bh) / (1.2 * len)) * 0.95)));
}

/** 고를 글자 크기 (그림 픽셀): 지금 크기 언저리에서 6개 */
export function sizeSteps(now: number): number[] {
  const all = [16, 20, 24, 28, 32, 40, 48, 56, 64, 72, 80, 96, 112, 128, 160, 200, 240];
  return all.filter((n) => n >= now * 0.6 && n <= now * 3.2 && Math.abs(n - now) > now * 0.08).slice(0, 6);
}

/** 다시 그리는 지시에 붙일 말 (그림 픽셀 기준, 자리는 그림에 대한 % — 서버 지시 200자 안) */
/** brief = 괄호 설명을 뺀 짧은 말 (배경 지시와 같이 보낼 때 200자 안에 들게) */
export function tweakLine(t: SizeTarget, nat: Nat, w: Tweak, brief = false): string {
  const size = w.px ? `글자 높이를 약 ${w.px}px로${brief ? "" : ` (포스터 ${nat.w}×${nat.h}px 기준, 지금 약 ${nowPx(t, nat)}px)`}` : "";
  const face = w.font ? `글꼴은 ${FONTS[w.font].say}` : "";
  const pct = (n: number, of: number) => Math.round((n / of) * 100);
  const move = w.at ? `글 가운데를 가로 약 ${pct(w.at[0], nat.w)}% · 세로 약 ${pct(w.at[1], nat.h)}% 자리로 옮기기${brief ? "" : " (왼쪽 위 0%)"}` : "";
  return `"${t.text}" ${[size, face, move].filter(Boolean).join(", ")}`;
}

/** 글 상자의 가운데 (그림 픽셀) */
export const boxCenter = (t: SizeTarget, nat: Nat): [number, number] => [((t.box[0] + t.box[2] / 2) / 100) * nat.w, ((t.box[1] + t.box[3] / 2) / 100) * nat.h];

export type Rect = { x: number; y: number; w: number; h: number };

/**
 * 그림을 캔버스에 그리고, 고친 것이 있으면 원래 글자 자리를 주변 색으로 덮은 뒤 새 글자를 (옮긴) 자리에 그린다.
 * 고친 것이 없으면 그 글 상자를 점선으로. 돌려주는 값 = 지금 글자가 그려진 자리 (끌어 옮기기에 씀).
 * alive = 기다리는 사이 화면이 바뀌었으면 false (글꼴을 불러오는 동안)
 */
export async function paintTweak(cv: HTMLCanvasElement, el: HTMLImageElement, target: SizeTarget | null, w: Tweak, alive: () => boolean): Promise<Rect | null> {
  if (!el.naturalWidth) return null;
  const W = el.naturalWidth;
  const H = el.naturalHeight;
  if (cv.width !== W) cv.width = W;
  if (cv.height !== H) cv.height = H;
  const g = cv.getContext("2d");
  if (!g) return null;
  g.drawImage(el, 0, 0);
  if (!target) return null;
  const [bx, by, bw, bh] = [(target.box[0] / 100) * W, (target.box[1] / 100) * H, (target.box[2] / 100) * W, (target.box[3] / 100) * H];
  if (!tweaked(w)) {
    g.setLineDash([W / 80, W / 120]);
    g.lineWidth = W / 300;
    g.strokeStyle = "rgba(255,255,255,0.95)";
    g.strokeRect(bx, by, bw, bh);
    g.setLineDash([W / 80, W / 120]);
    g.lineDashOffset = W / 80;
    g.strokeStyle = "rgba(0,0,0,0.55)";
    g.strokeRect(bx, by, bw, bh);
    g.setLineDash([]);
    g.lineDashOffset = 0;
    return { x: bx, y: by, w: bw, h: bh };
  }
  // 덮을 색 = 상자 바로 바깥 테두리의 평균 색
  // 글 AI 가 준 상자는 실제 글자보다 좁을 때가 있어 옆으로 넉넉히 덮는다 (2026-12-07 실서버: 왼쪽 끝 글자 조각이 남음)
  const pad = Math.max(4, bh * 0.12);
  const padX = Math.max(pad, bw * 0.22);
  const ring = (sx: number, sy: number, sw: number, sh: number) => {
    const x0 = Math.max(0, Math.min(W - 1, Math.round(sx)));
    const y0 = Math.max(0, Math.min(H - 1, Math.round(sy)));
    const d = g.getImageData(x0, y0, Math.max(1, Math.min(W - x0, Math.round(sw))), Math.max(1, Math.min(H - y0, Math.round(sh)))).data;
    let r = 0, gg = 0, b = 0, n = 0;
    for (let k = 0; k < d.length; k += 16) { r += d[k]; gg += d[k + 1]; b += d[k + 2]; n++; }
    return [r / n, gg / n, b / n];
  };
  const parts = [ring(bx - padX, by - pad * 2, bw + padX * 2, pad), ring(bx - padX, by + bh + pad, bw + padX * 2, pad)];
  const [r, gg, b] = [0, 1, 2].map((c) => (parts[0][c] + parts[1][c]) / 2);
  // 덮는 판은 가장자리를 흐리게 (딱딱한 네모로 보이지 않게)
  g.save();
  g.fillStyle = `rgb(${r},${gg},${b})`;
  g.shadowColor = `rgb(${r},${gg},${b})`;
  g.shadowBlur = Math.max(8, pad * 2.5);
  for (let k = 0; k < 3; k++) g.fillRect(bx - padX, by - pad, bw + padX * 2, bh + pad * 2);
  g.restore();
  const f = FONTS[w.font ?? "gothic"];
  const family = f.css.startsWith("var(") ? getComputedStyle(document.body).getPropertyValue("--font-gmarket") || "sans-serif" : f.css;
  const size = w.px ?? nowPx(target, { w: W, h: H });
  await document.fonts.load(`${f.weight} ${size}px ${family}`).catch(() => undefined);
  if (!alive()) return null;
  g.font = `${f.weight} ${size}px ${family}`;
  // 글자 색 = 글자가 놓일 자리 바탕의 밝기에 맞춰 검정 · 흰색 (옮긴 자리면 그 자리의 색)
  const [cx0, cy0] = w.at ?? [bx + bw / 2, by + bh / 2];
  const under = w.at ? ring(cx0 - size, cy0 - size / 2, size * 2, size) : [r, gg, b];
  g.fillStyle = under[0] * 0.299 + under[1] * 0.587 + under[2] * 0.114 > 150 ? "#1a1a1a" : "#ffffff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  // 원래 상자 폭(넘치면 그림 폭의 94%) 안에서 낱말 단위로 접는다
  const maxW = Math.max(bw, Math.min(W * 0.94, size * 3));
  const lines: string[] = [];
  for (const word of target.text.split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && g.measureText(`${last} ${word}`).width <= maxW) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  const lh = size * 1.2;
  // 가장 긴 줄 · 줄 묶음이 포스터 밖으로 나가지 않게 가운데 자리를 옮긴다
  const widest = Math.max(...lines.map((l) => g.measureText(l).width));
  const tall = lh * lines.length;
  const mx = W * 0.03 + widest / 2;
  const my = H * 0.02 + tall / 2;
  const cx = Math.min(Math.max(cx0, mx), W - mx);
  const cy = Math.min(Math.max(cy0, my), H - my);
  const top = cy - (lh * (lines.length - 1)) / 2;
  lines.forEach((l, k) => g.fillText(l, cx, top + k * lh));
  return { x: cx - widest / 2, y: cy - tall / 2, w: widest, h: tall };
}

/** 배경색 고르기 (이름은 다시 그리는 지시에 같이 씀) */
export const BG_COLORS: readonly { name: string; hex: string }[] = [
  { name: "흰색", hex: "#FFFFFF" },
  { name: "아이보리", hex: "#F6F1E7" },
  { name: "베이지", hex: "#E6D7BF" },
  { name: "연분홍", hex: "#F6D6DA" },
  { name: "하늘색", hex: "#D3E6F5" },
  { name: "연두", hex: "#DCEBCB" },
  { name: "노랑", hex: "#F6D34A" },
  { name: "주황", hex: "#EF8A2B" },
  { name: "빨강", hex: "#D23A31" },
  { name: "초록", hex: "#2E6A48" },
  { name: "남색", hex: "#1E2944" },
  { name: "검정", hex: "#121212" },
];

/** 배경 고치기 지시 (색 · 사진) */
export function bgLine(bg: { name: string; hex: string } | null, photo: boolean): string {
  if (photo) return "배경을 사장님이 올린 사진으로 바꾸기 (글자는 그대로)";
  if (!bg) return "";
  return `배경색을 ${bg.name ? `${bg.name}(${bg.hex})` : bg.hex}으로 바꾸기 (글자 · 상품 · 사진 속 물건은 그대로)`;
}

/** 다시 그리는 지시 한 줄 (서버 200자 안): 글자 고침 + 배경 고침 */
export function tapInstruction(target: SizeTarget | null, nat: Nat | null, w: Tweak, bg: { name: string; hex: string } | null, photo: boolean): string {
  const back = bgLine(bg, photo);
  const glyph = (brief: boolean) => (target && nat && tweaked(w) ? tweakLine(target, nat, w, brief) : "");
  const join = (brief: boolean) => [glyph(brief), back].filter(Boolean).join(" / ");
  const full = join(false);
  return (full.length <= 200 ? full : join(true)).slice(0, 200);
}
