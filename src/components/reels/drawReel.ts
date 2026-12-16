import { ENDING_SECONDS } from "@/lib/reels/refs";
import { sceneAt, type ReelPlan } from "@/lib/reels/plan";
import { breakLines, lineText, toWords, type Word } from "@/lib/reels/text";

/**
 * 릴스 한 장면을 캔버스에 그린다 (미리 보기와 영상 뽑기가 같이 쓴다).
 * 인스타 화면 글자에 가리지 않게 글은 위 240 ~ 아래 1536, 좌우 120 안에만 둔다.
 * 프로필 목록에서 잘리는 가운데 3:4(위 240 ~ 아래 1680) 안이기도 하다.
 */
export const W = 1080;
export const H = 1920;
export const FPS = 30;

const SIDE = 120;
const TEXT_W = W - SIDE * 2;
const TOP = 250;
const CENTER = W / 2;
const FONT = '"Pretendard Variable", Pretendard, sans-serif';
const DARK = "#111111";

export const ACCENTS = { yellow: { label: "노랑", color: "#FFE04A" }, orange: { label: "주황", color: "#FF9A3C" }, mint: { label: "민트", color: "#7CF2C8" }, white: { label: "없음", color: "#FFFFFF" } } as const;
export type Accent = keyof typeof ACCENTS;

/** 사진 · 영상의 지금 화면. at = 영상에서 쓰기 시작할 초 */
export type ReelMedia = { kind: "photo"; el: HTMLImageElement } | { kind: "video"; el: HTMLVideoElement; at: number; length: number };

type Ctx = CanvasRenderingContext2D;
type Fitted = { lines: Word[][]; size: number };
const setFont = (g: Ctx, size: number, weight = 800) => {
  g.font = `${weight} ${size}px ${FONT}`;
};

export async function loadReelFont(text: string): Promise<void> {
  await Promise.all([700, 800].map((w) => document.fonts.load(`${w} 60px ${FONT}`, text || "가").catch(() => undefined)));
}

/** 정한 줄 수 안에 드는 가장 큰 크기. 가장 작은 크기로도 넘치면 줄을 늘린다 (글을 자르지 않는다) */
function fit(g: Ctx, text: string, max: number, sizes: readonly number[], maxLines: number): Fitted {
  const words = toWords(text);
  let out: Fitted = { lines: [], size: sizes[0] };
  for (const size of sizes) {
    setFont(g, size);
    const width = (t: string) => g.measureText(t).width;
    const lines = breakLines(words, width, max);
    out = { lines, size };
    if (lines.length <= maxLines && lines.every((l) => width(lineText(l)) <= max)) break;
  }
  return out;
}

const LEAD = 1.24;
const blockH = (f: Fitted) => f.lines.length * f.size * LEAD;

type Look = { color: string; hot: string; outline?: boolean; box?: string; weight?: number };

/** 가운데 정렬로 줄을 쌓는다. y = 첫 줄 위 */
function drawLines(g: Ctx, f: Fitted, y: number, look: Look) {
  setFont(g, f.size, look.weight);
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

/** 사진 · 영상을 칸에 꽉 차게. 사진은 천천히 다가가거나 물러난다 */
function drawMedia(g: Ctx, m: ReelMedia | undefined, box: { y: number; h: number }, progress: number, index: number) {
  g.fillStyle = DARK;
  g.fillRect(0, box.y, W, box.h);
  if (!m) return;
  const [mw, mh] = m.kind === "photo" ? [m.el.naturalWidth, m.el.naturalHeight] : [m.el.videoWidth, m.el.videoHeight];
  if (!mw || !mh) return;
  const zoom = m.kind === "photo" ? 1 + 0.07 * (index % 2 ? 1 - progress : progress) : 1;
  const s = Math.max(W / mw, box.h / mh) * zoom;
  g.save();
  g.beginPath();
  g.rect(0, box.y, W, box.h);
  g.clip();
  g.drawImage(m.el, (W - mw * s) / 2, box.y + (box.h - mh * s) / 2, mw * s, mh * s);
  g.restore();
}

/** 정보 틀: 위 제목 판 · 가운데 화면 · 아래 사실 한 줄 */
const BAND = { y: 560, h: 760 };

export function drawReel(g: Ctx, plan: ReelPlan, media: readonly ReelMedia[], shop: string, accent: Accent, t: number): void {
  const { index, local, seconds } = sceneAt(plan, t);
  const hot = ACCENTS[accent].color;
  g.fillStyle = DARK;
  g.fillRect(0, 0, W, H);
  if (index >= plan.scenes.length) {
    drawEnding(g, plan, media, shop, hot, local);
    return;
  }
  const scene = plan.scenes[index];
  const progress = Math.min(1, local / seconds);
  // 자막은 장면이 바뀔 때 짧게 떠오른다. 제목은 첫 화면부터 그대로 (표지로 쓰이는 화면)
  const enter = index === 0 ? 1 : Math.min(1, local / 0.16);
  const rise = (draw: () => void) => {
    g.save();
    g.globalAlpha = enter;
    g.translate(0, (1 - enter) * 18);
    draw();
    g.restore();
  };

  if (plan.kind === "info") {
    drawMedia(g, media[index], BAND, progress, index);
    const title = fit(g, plan.title, TEXT_W + 60, [100, 92, 84, 76, 68], 2);
    drawLines(g, title, BAND.y - 48 - blockH(title), { color: "#FFFFFF", hot });
    if (scene.caption) rise(() => drawLines(g, fit(g, scene.caption, TEXT_W, [72, 66, 60, 54], 2), BAND.y + BAND.h + 38, { color: "#FFFFFF", hot, weight: 700 }));
    return;
  }

  drawMedia(g, media[index], { y: 0, h: H }, progress, index);
  const shade = g.createLinearGradient(0, 0, 0, 720);
  shade.addColorStop(0, "rgba(0,0,0,0.5)");
  shade.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = shade;
  g.fillRect(0, 0, W, 720);

  if (plan.kind === "compare") {
    const title = fit(g, plan.title, TEXT_W - 40, [76, 70, 64, 58], 2);
    drawLines(g, title, TOP, { color: "#FFFFFF", hot, box: DARK });
    if (scene.label) rise(() => drawLines(g, fit(g, scene.label, TEXT_W, [120, 108, 96, 84], 1), TOP + blockH(title) + 36, { color: hot, hot, outline: true }));
    if (scene.caption) {
      const caption = fit(g, scene.caption, TEXT_W - 40, [64, 58, 52], 2);
      rise(() => drawLines(g, caption, 1500 - blockH(caption), { color: "#FFFFFF", hot, box: "rgba(17,17,17,0.82)", weight: 700 }));
    }
    return;
  }
  drawLines(g, fit(g, plan.title, TEXT_W, [104, 96, 88, 80, 72], 2), TOP, { color: "#FFFFFF", hot, outline: true });
  if (scene.caption) {
    const caption = fit(g, scene.caption, TEXT_W, [66, 60, 54], 2);
    rise(() => drawLines(g, caption, 1500 - blockH(caption), { color: "#FFFFFF", hot, outline: true, weight: 700 }));
  }
}

/** 끝 장면: 마지막 화면을 어둡게 깔고 가게 이름 + 한 줄 */
function drawEnding(g: Ctx, plan: ReelPlan, media: readonly ReelMedia[], shop: string, hot: string, local: number) {
  const last = plan.scenes.length - 1;
  drawMedia(g, media[last], { y: 0, h: H }, 1, last);
  g.fillStyle = `rgba(0,0,0,${0.56 * Math.min(1, local / 0.25)})`;
  g.fillRect(0, 0, W, H);
  const name = fit(g, shop, TEXT_W, [128, 112, 98, 86, 74], 2);
  const line = plan.ending ? fit(g, plan.ending, TEXT_W, [62, 56, 50], 2) : null;
  const total = blockH(name) + (line ? 40 + blockH(line) : 0);
  const y = H * 0.46 - total / 2;
  g.save();
  g.globalAlpha = Math.min(1, local / 0.25);
  drawLines(g, name, y, { color: "#FFFFFF", hot });
  if (line) drawLines(g, line, y + blockH(name) + 40, { color: hot, hot, weight: 700 });
  g.restore();
}

/** 영상 조각을 시각 t 의 화면에 맞춘다. 조각이 짧으면 마지막 화면에서 멈춘다 */
export function clipTime(m: Extract<ReelMedia, { kind: "video" }>, local: number): number {
  return Math.max(0, Math.min(m.at + local, m.length - 0.05));
}

export function cue(video: HTMLVideoElement, time: number): void {
  video.currentTime = time;
}

export const reelLength = (plan: ReelPlan) => plan.scenes.reduce((n, s) => n + s.seconds, 0) + ENDING_SECONDS;
