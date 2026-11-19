/**
 * 원본 크기로 나누기 시험 (2026-11-19 사용자 "포토샵 느낌으로 옮기고 고치되 화질이 깨지면 안 된다") — 계산만.
 * 그림을 읽는 쪽(Claude)이 고른 "옮길 것" 목록을 너그럽게 받아 정리하고, 0~1000 네모를 원본 픽셀 네모로 바꾼다.
 */
export const MAX_TARGETS = 6;
/** 0~1000 기준으로 이보다 작은 네모는 버린다 (점·찌꺼기) */
const MIN_SIDE = 15;

export type SplitKind = "object" | "text";
export type SplitTarget = { label: string; kind: SplitKind; prompt: string; box: [number, number, number, number] };

export function parseTargets(raw: unknown): SplitTarget[] {
  const list = (raw as { targets?: unknown })?.targets;
  if (!Array.isArray(list)) return [];
  const out: SplitTarget[] = [];
  for (const t of list) {
    const o = t as { label?: unknown; kind?: unknown; prompt?: unknown; box?: unknown };
    const label = typeof o.label === "string" ? o.label.trim().slice(0, 20) : "";
    const prompt = typeof o.prompt === "string" ? o.prompt.trim().slice(0, 60).trim() : "";
    if (!label || !prompt || (o.kind !== "object" && o.kind !== "text")) continue;
    if (!Array.isArray(o.box) || o.box.length !== 4 || !o.box.every((n) => typeof n === "number" && Number.isFinite(n))) continue;
    const [a, b, c, d] = (o.box as number[]).map((n) => Math.min(1000, Math.max(0, n)));
    const box: SplitTarget["box"] = [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)];
    if (box[2] - box[0] < MIN_SIDE || box[3] - box[1] < MIN_SIDE) continue;
    out.push({ label, kind: o.kind, prompt, box });
    if (out.length >= MAX_TARGETS) break;
  }
  return out;
}

/**
 * 가장자리 다듬기 (2026-11-19 사용자 "테두리가 살짝 다닥다닥"): 오리는 모델 마스크는 0·255 두 단계뿐이라 계단처럼 보인다.
 * 1) 가우시안(σ≈1, 5칸 [1,4,6,4,1]/16)으로 경계에 중간값을 만들고 2) LO 아래를 0 으로 당겨 부드러운 구간이 물건 안쪽에 오게 한다
 * — 바깥 한 칸만 아주 옅게(약 8%), 두 칸 밖은 0 이라 원래 배경색이 테두리에 거의 비치지 않는다. 마스크는 원본 크기 한 채널.
 */
const LO = 64;
const K = [1, 4, 6, 4, 1];

export function softenMask(mask: Uint8Array, w: number, h: number): Uint8Array {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const out = new Uint8Array(w * h);
  if (x1 < 0) return out;
  // 마스크가 있는 네모 + 2칸만 계산 (원본 크기 그림에서도 빠르게)
  const ax = Math.max(0, x0 - 2), bx = Math.min(w - 1, x1 + 2), ay = Math.max(0, y0 - 2), by = Math.min(h - 1, y1 + 2);
  const rw = bx - ax + 1, rh = by - ay + 1;
  const tmp = new Float32Array(rw * rh);
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      let s = 0;
      for (let k = -2; k <= 2; k++) {
        const sx = ax + x + k;
        if (sx >= 0 && sx < w) s += K[k + 2] * mask[(ay + y) * w + sx];
      }
      tmp[y * rw + x] = s / 16;
    }
  }
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      let s = 0;
      for (let k = -2; k <= 2; k++) {
        const sy = y + k;
        if (ay + sy >= 0 && ay + sy < h && sy >= 0 && sy < rh) s += K[k + 2] * tmp[sy * rw + x];
      }
      const v = ((s / 16 - LO) * 255) / (255 - LO);
      out[(ay + y) * w + ax + x] = v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v);
    }
  }
  return out;
}

export type PixelBox = { x0: number; y0: number; x1: number; y1: number };

/** 0~1000 네모 → 원본 픽셀 네모. pad = 네모 너비·높이에 대한 바깥 여유 비율. 그림 밖으로는 안 나감 */
export function toPixelBox(box: SplitTarget["box"], w: number, h: number, pad: number): PixelBox {
  const x0 = (box[0] / 1000) * w, y0 = (box[1] / 1000) * h, x1 = (box[2] / 1000) * w, y1 = (box[3] / 1000) * h;
  const px = (x1 - x0) * pad, py = (y1 - y0) * pad;
  const clamp = (v: number, max: number) => Math.min(max, Math.max(0, Math.round(v)));
  return { x0: clamp(x0 - px, w), y0: clamp(y0 - py, h), x1: clamp(x1 + px, w), y1: clamp(y1 + py, h) };
}
