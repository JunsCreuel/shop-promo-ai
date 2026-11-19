/**
 * 레이어로 나누기 시험 (2026-11-19 사용자 "수정 모드에서 오브제를 누끼처럼 하나하나 떼어 옮길 수 있게") — 화면·서버가 같이 쓰는 계산.
 * 레이어 = 원래 그림과 같은 크기의 투명 PNG 한 장 (fal Qwen Image Layered).
 */
export type Box = { x: number; y: number; w: number; h: number };

/** 이 정도보다 투명한 점은 가장자리 찌꺼기로 보고 세지 않는다 */
const SOLID = 8;

/** RGBA 바이트에서 그림이 차지한 네모와 넓이 비율 (소수 둘째 자리) */
export function alphaBox(rgba: ArrayLike<number>, w: number, h: number): { box: Box | null; cover: number } {
  let x0 = w, y0 = h, x1 = -1, y1 = -1, n = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (rgba[(y * w + x) * 4 + 3] <= SOLID) continue;
      n++;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (!n) return { box: null, cover: 0 };
  return { box: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }, cover: Math.round((n / (w * h)) * 100) / 100 };
}

export type HitLayer = { alpha: ArrayLike<number>; w: number; h: number; dx: number; dy: number; visible: boolean };

/** 누른 자리(원래 그림 좌표)의 맨 위 레이어 번호. 배열 뒤가 위. 없으면 -1 */
export function topLayerAt(layers: HitLayer[], x: number, y: number): number {
  for (let i = layers.length - 1; i >= 0; i--) {
    const l = layers[i];
    if (!l.visible) continue;
    const lx = Math.floor(x - l.dx);
    const ly = Math.floor(y - l.dy);
    if (lx < 0 || ly < 0 || lx >= l.w || ly >= l.h) continue;
    if (l.alpha[(ly * l.w + lx) * 4 + 3] > SOLID) return i;
  }
  return -1;
}
