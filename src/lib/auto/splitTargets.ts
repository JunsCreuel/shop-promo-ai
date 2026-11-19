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

export type PixelBox = { x0: number; y0: number; x1: number; y1: number };

/** 0~1000 네모 → 원본 픽셀 네모. pad = 네모 너비·높이에 대한 바깥 여유 비율. 그림 밖으로는 안 나감 */
export function toPixelBox(box: SplitTarget["box"], w: number, h: number, pad: number): PixelBox {
  const x0 = (box[0] / 1000) * w, y0 = (box[1] / 1000) * h, x1 = (box[2] / 1000) * w, y1 = (box[3] / 1000) * h;
  const px = (x1 - x0) * pad, py = (y1 - y0) * pad;
  const clamp = (v: number, max: number) => Math.min(max, Math.max(0, Math.round(v)));
  return { x0: clamp(x0 - px, w), y0: clamp(y0 - py, h), x1: clamp(x1 + px, w), y1: clamp(y1 + py, h) };
}
