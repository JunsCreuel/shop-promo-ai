import type { Tone } from "./edit";

export type Rgb = readonly [number, number, number];
const lumaOf = ([r, g, b]: Rgb) => r * 0.299 + g * 0.587 + b * 0.114;
const clamp = (n: number) => Math.round(Math.min(0.6, Math.max(-0.6, n)) * 20) / 20;
/** 피사체가 다르면 밝기도 원래 다르므로 차이의 일부만 좁힌다 */
const PART = 0.6;

/** 앞 장면의 평균 밝기와 색온도 쪽으로 (1 = drawReel tintOf 의 ±25% · 파랑 44) */
export function matchTone(now: Rgb, before: Rgb): Tone {
  const light = (lumaOf(before) / Math.max(1, lumaOf(now)) - 1) / 0.25;
  const rb = ([r, , b]: Rgb) => r / Math.max(1, b);
  const gap = rb(before) / rb(now);
  const warm = (gap >= 1 ? 1 - 1 / gap : gap - 1) / (44 / 255);
  return { light: clamp(light * PART), warm: clamp(warm * PART) };
}
