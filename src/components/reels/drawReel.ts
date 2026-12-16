import { FPS, H, W, cutAt, place, sourceAt, textOn, type Cut, type CutText, type EditPlan, type Placed, type TextFont, type Tone } from "@/lib/reels/edit";
import { breakLines, lineText, toWords, type Word } from "@/lib/reels/text";

/**
 * 릴스 한 장면을 캔버스에 그린다 (미리 보기와 영상 뽑기가 같이 쓴다).
 * 인스타 화면 글자에 가리지 않게 글은 위 240 ~ 아래 1536, 좌우 120 안에만 둔다.
 * 프로필 목록에서 잘리는 가운데 3:4(위 240 ~ 아래 1680) 안이기도 하다.
 */
export { FPS, H, W };

const SIDE = 120;
const TEXT_W = W - SIDE * 2;
const TOP = 250;
const BOTTOM = 1500;
const CENTER = W / 2;
const FONT = '"Pretendard Variable", Pretendard, sans-serif';
const FONTS: Record<TextFont, string> = { gothic: FONT, serif: `"MaruBuri", ${FONT}`, round: `"NanumSquareNeo", ${FONT}` };
const DARK = "#111111";

export const ACCENTS = { yellow: { label: "노랑", color: "#FFE04A" }, orange: { label: "주황", color: "#FF9A3C" }, mint: { label: "민트", color: "#7CF2C8" }, white: { label: "없음", color: "#FFFFFF" } } as const;
export type Accent = keyof typeof ACCENTS;

/** 사진 · 영상의 지금 화면. at = 영상에서 쓰기 시작할 초 */
export type ReelMedia = { kind: "photo"; el: HTMLImageElement } | { kind: "video"; el: HTMLVideoElement; at: number; length: number };

type Ctx = CanvasRenderingContext2D;
type Fitted = { lines: Word[][]; size: number; font: TextFont };
const setFont = (g: Ctx, size: number, weight = 800, font: TextFont = "gothic") => {
  g.font = `${weight} ${size}px ${FONTS[font]}`;
};

export async function loadReelFont(text: string): Promise<void> {
  await Promise.all(Object.values(FONTS).flatMap((f) => [700, 800].map((w) => document.fonts.load(`${w} 60px ${f}`, text || "가").catch(() => undefined))));
}

/** 정한 줄 수 안에 드는 가장 큰 크기. 가장 작은 크기로도 넘치면 줄을 늘린다 (글을 자르지 않는다) */
function fit(g: Ctx, text: string, max: number, sizes: readonly number[], maxLines: number, font: TextFont = "gothic"): Fitted {
  const words = toWords(text);
  let out: Fitted = { lines: [], size: sizes[0], font };
  for (const size of sizes) {
    setFont(g, size, 800, font);
    const width = (t: string) => g.measureText(t).width;
    const lines = breakLines(words, width, max);
    out = { lines, size, font };
    if (lines.length <= maxLines && lines.every((l) => width(lineText(l)) <= max)) break;
  }
  return out;
}

const LEAD = 1.24;
const blockH = (f: Fitted) => f.lines.length * f.size * LEAD;

type Look = { color: string; hot: string; outline?: boolean; box?: string; weight?: number };

/** 가운데 정렬로 줄을 쌓는다. y = 첫 줄 위 */
function drawLines(g: Ctx, f: Fitted, y: number, look: Look) {
  setFont(g, f.size, look.weight, f.font);
  g.textBaseline = "middle";
  g.textAlign = "left";
  g.lineJoin = "round";
  const space = g.measureText(" ").width;
  const lh = f.size * LEAD;
  const widths = f.lines.map((l) => g.measureText(lineText(l)).width);
  if (look.box) {
    g.fillStyle = look.box;
    f.lines.forEach((_, i) => g.fillRect(CENTER - widths[i] / 2 - f.size * 0.3, Math.floor(y + i * lh), widths[i] + f.size * 0.6, Math.ceil(lh)));
  }
  f.lines.forEach((line, i) => {
    let x = CENTER - widths[i] / 2;
    const cy = y + (i + 0.5) * lh + f.size * 0.03;
    for (const word of line) {
      for (const run of word) {
        if (look.outline) {
          g.strokeStyle = DARK;
          g.lineWidth = f.size * 0.18;
          g.strokeText(run.text, x, cy);
        }
        g.fillStyle = run.hot ? look.hot : look.color;
        g.fillText(run.text, x, cy);
        x += g.measureText(run.text).width;
      }
      x += space;
    }
  });
}

/** 원본을 계획한 구도로 놓는다. 움직임은 계획에 적힌 때만 */
function drawMedia(g: Ctx, m: ReelMedia | undefined, cut: Cut, progress: number, tone: string) {
  g.fillStyle = cut.frame.view === "whole" ? tone : DARK;
  g.fillRect(0, 0, W, H);
  const [mw, mh] = m ? mediaSize(m) : [0, 0];
  if (!m || !mw || !mh) return;
  const push = cut.motion === "none" || m.kind === "video" ? 1 : 1 + 0.07 * (cut.motion === "in" ? progress : 1 - progress);
  const p = place(cut.frame, mw, mh, push);
  g.save();
  g.beginPath();
  g.rect(0, p.top, W, p.height);
  g.clip();
  const tint = cut.tone && tintOf(cut.tone);
  if (tint) g.filter = tint.filter;
  g.drawImage(m.el, p.x, p.y, p.w, p.h);
  if (tint) {
    g.filter = "none";
    g.globalCompositeOperation = "multiply";
    g.fillStyle = tint.color;
    g.fillRect(0, p.top, W, p.height);
  }
  g.restore();
}
/** 밝기는 ±25%, 색온도는 흰색을 곱해 맞춘다 (따뜻하게 = 파랑을 덜고, 차갑게 = 빨강을 던다) */
export function tintOf({ light, warm }: Tone): { filter: string; color: string } | null {
  if (!light && !warm) return null;
  const cut = Math.round(Math.abs(warm) * 44);
  const color = warm > 0 ? `rgb(255, ${255 - Math.round(cut / 4)}, ${255 - cut})` : `rgb(${255 - cut}, ${255 - Math.round(cut / 4)}, 255)`;
  return { filter: `brightness(${1 + light * 0.25})`, color };
}
const mediaSize = (m: ReelMedia): [number, number] => (m.kind === "photo" ? [m.el.naturalWidth, m.el.naturalHeight] : [m.el.videoWidth, m.el.videoHeight]);

const SIZES: Record<CutText["size"], readonly number[]> = { huge: [128, 112, 98, 86, 74], big: [104, 96, 88, 80, 72], mid: [68, 62, 56], small: [54, 50, 46] };
const GAP = 12;

type Row = { x: CutText; n: number; f: Fitted; y: number };
/** 같은 자리의 글을 한 덩어리로 쌓는다. 나중에 나오는 글의 자리도 처음부터 비워 둬서 먼저 나온 글이 밀리지 않는다 */
function stacks(g: Ctx, cut: Cut, band: Placed | null): { top: number; total: number; rows: Row[] }[] {
  return (["top", "center", "bottom"] as const).flatMap((where) => {
    const all = cut.texts.flatMap((x, n) => (x.place === where && x.text.trim() ? [{ x, n, f: fit(g, x.text, TEXT_W, SIZES[x.size], 2, x.font) }] : []));
    if (!all.length) return [];
    const total = all.reduce((n, r) => n + blockH(r.f), 0) + GAP * (all.length - 1);
    const top = where === "center" ? H * 0.46 - total / 2 : where === "top" ? (band ? band.top - 48 - total : TOP) : band ? band.top + band.height + 44 : BOTTOM - total;
    let y = top;
    const rows = all.map((r) => {
      const row = { ...r, y };
      y += blockH(r.f) + GAP;
      return row;
    });
    return [{ top, total, rows }];
  });
}
const bandOf = (cut: Cut, m: ReelMedia | undefined): Placed | null => (m && cut.frame.view !== "fill" ? place(cut.frame, ...mediaSize(m)) : null);

/** 시각 t 에 보이는 자막이 놓인 자리 (화면에서 자막을 눌러 고르게). n = 그 컷의 몇 번째 자막인지 */
export function textAreas(g: Ctx, edit: EditPlan, media: ReadonlyMap<string, ReelMedia>, t: number): { n: number; x0: number; x1: number; y0: number; y1: number }[] {
  const { index, local } = cutAt(edit, t);
  const cut = edit.cuts[index];
  if (!cut) return [];
  return stacks(g, cut, bandOf(cut, media.get(cut.source)))
    .flatMap((s) => s.rows)
    .filter((r) => textOn(cut, r.x, local))
    .map(({ n, f, y }) => {
      setFont(g, f.size, 800, f.font);
      const half = Math.max(...f.lines.map((l) => g.measureText(lineText(l)).width)) / 2 + f.size * 0.3;
      return { n, x0: CENTER - half, x1: CENTER + half, y0: y, y1: y + blockH(f) };
    });
}

function drawTexts(g: Ctx, cut: Cut, before: Cut | undefined, local: number, hot: string, band: Placed | null) {
  for (const { top, total, rows } of stacks(g, cut, band)) {
    const on = rows.filter((r) => textOn(cut, r.x, local));
    if (on.some((r) => r.x.look === "shade")) shade(g, top, total);
    for (const { x, f, y } of rows) {
      if (textOn(cut, x, local)) {
        // 앞 컷에서 이어지는 글은 다시 떠오르지 않는다
        const kept = x.from === 0 && (!before || before.texts.some((p) => p.text === x.text && p.place === x.place && p.to === null));
        const enter = kept ? 1 : Math.min(1, (local - x.from) / 0.16);
        g.save();
        g.globalAlpha = enter;
        const color = x.ink === "accent" ? hot : x.ink === "dark" ? DARK : "#FFFFFF";
        drawLines(g, f, y, { color, hot: x.ink === "dark" ? DARK : hot, outline: x.look === "outline", box: x.look === "box" ? DARK : undefined, weight: x.size === "mid" || x.size === "small" ? 700 : 800 });
        g.restore();
      }
    }
  }
}

/** 글 뒤만 부드럽게 어둡게 */
function shade(g: Ctx, y: number, tall: number) {
  const [from, to] = [y - 240, y + tall + 240];
  const s = g.createLinearGradient(0, from, 0, to);
  const edge = 240 / (to - from);
  s.addColorStop(0, "rgba(0,0,0,0)");
  s.addColorStop(edge, "rgba(0,0,0,0.56)");
  s.addColorStop(1 - edge, "rgba(0,0,0,0.56)");
  s.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = s;
  g.fillRect(0, from, W, to - from);
}

/** 편집 계획의 시각 t 화면. 계획에 없는 제목 · 자막 · 확대 · 끝 장면을 더하지 않는다 */
export function drawEdit(g: Ctx, edit: EditPlan, media: ReadonlyMap<string, ReelMedia>, accent: Accent, t: number, toneOf: (source: string) => string = () => DARK, words = true): void {
  const { index, local } = cutAt(edit, t);
  const cut = edit.cuts[index];
  if (!cut) {
    g.fillStyle = DARK;
    g.fillRect(0, 0, W, H);
    return;
  }
  const m = media.get(cut.source);
  drawMedia(g, m, cut, Math.min(1, local / cut.seconds), toneOf(cut.source));
  if (cut.dim) {
    g.fillStyle = `rgba(0,0,0,${cut.dim * Math.min(1, local / 0.25)})`;
    g.fillRect(0, 0, W, H);
  }
  if (words) drawTexts(g, cut, edit.cuts[index - 1], local, ACCENTS[accent].color, bandOf(cut, m));
}

/** 컷이 시작하고 local 초 뒤에 보일 조각의 시각 (타임라인 그림 · 저장과 같은 계산) */
export function clipTime(m: Extract<ReelMedia, { kind: "video" }>, local: number): number {
  return sourceAt(m.at, local, m.length);
}

export function cue(video: HTMLVideoElement, time: number): void {
  video.currentTime = time;
}
