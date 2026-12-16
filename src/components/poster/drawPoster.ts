import type { TextFont } from "@/lib/reels/edit";
import { LEAD, bledArea, placePhoto, type Laid, type Measure } from "@/lib/poster/layout";
import { inkOn, type PartId, type PhotoLook } from "@/lib/poster/poster";
import { swatchesOf } from "@/lib/poster/color";

const BASE = '"Pretendard Variable", Pretendard, sans-serif';
const FONTS: Record<TextFont, string> = { gothic: BASE, serif: `"MaruBuri", ${BASE}`, round: `"NanumSquareNeo", ${BASE}` };
const setFont = (g: CanvasRenderingContext2D, size: number, font: TextFont) => {
  g.font = `800 ${size}px ${FONTS[font]}`;
  g.letterSpacing = `${-0.02 * size}px`;
};

/** 사진 없는 포스터의 가는 줄 길이 */
const RULE = 880;
let ruler: CanvasRenderingContext2D | null = null;
export const measure: Measure = (text, size, font) => {
  ruler ??= document.createElement("canvas").getContext("2d");
  if (!ruler) return text.length * size;
  setFont(ruler, 100, font);
  return (ruler.measureText(text).width * size) / 100;
};

/** 포스터에 넣을 사진 한 장 (영상은 고른 화면) */
export type Still = { el: CanvasImageSource; w: number; h: number };
type Scene = { laid: Laid; band: string; photo: PhotoLook; still: Still | null; /** 폭 1000 기준 재단 여백 */ bleed: number };

/** 캔버스 전체 = 재단 크기 + 사방 여백. 고른 표시는 여기서 그리지 않는다 */
export function drawPoster(canvas: HTMLCanvasElement, { laid, band, photo, still, bleed }: Scene, showBleed = false) {
  const g = canvas.getContext("2d");
  if (!g) return;
  const edge = showBleed ? bleed : 0;
  const scale = canvas.width / (laid.w + edge * 2);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = band;
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.setTransform(scale, 0, 0, scale, edge * scale, edge * scale);
  if (still && laid.photo) {
    const area = bledArea(laid, laid.photo, bleed);
    const p = placePhoto(photo, area, still.w, still.h);
    g.save();
    g.beginPath();
    g.rect(area.x0, area.y0, area.x1 - area.x0, area.y1 - area.y0);
    g.clip();
    g.imageSmoothingQuality = "high";
    g.drawImage(still.el, p.x, p.y, p.w, p.h);
    g.restore();
  }
  g.fillStyle = inkOn(band);
  g.textAlign = "center";
  g.textBaseline = "middle";
  if (laid.rule !== undefined) g.fillRect((laid.w - RULE) / 2, laid.rule - 2, RULE, Math.max(4, 1 / scale));
  for (const b of laid.parts) {
    setFont(g, b.size, b.font);
    b.lines.forEach((line, i) => g.fillText(line, (b.x0 + b.x1) / 2, b.y0 + (i + 0.5) * b.size * LEAD));
  }
}

export const loadPosterFonts = (texts: Record<PartId, string>) => Promise.all(Object.values(FONTS).map((f) => document.fonts.load(`800 60px ${f}`, Object.values(texts).join("") || "가").catch(() => undefined)));

/** 사진에서 고른 띠 색 */
export function swatches(still: Still): string[] {
  const c = document.createElement("canvas");
  c.width = c.height = 48;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return swatchesOf([]);
  g.drawImage(still.el, 0, 0, 48, 48);
  return swatchesOf(g.getImageData(0, 0, 48, 48).data);
}
