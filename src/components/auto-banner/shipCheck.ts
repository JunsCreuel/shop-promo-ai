import type { BannerSize, Layer, TextLayer } from "../banner-editor/templates";
import type { SceneSpec } from "../scene3d/spec";
import { contrast } from "../scene3d/spec";
import { colorUnder, flatName, measureDesign, textBox, type Measure } from "../scene3d/measure";

/**
 * 출고 검수 (2026-11-12 사용자 지시 "자동 제작 배너가 손님에게 가기 전에 한 번 검수를 거치는 단계").
 * 손님에게 보여 주기 전에 코드가 재고(scene3d/measure.ts) 기계적으로 고칠 수 있는 것은 바로 고친다. AI·비용 없음.
 *  ① 글자 뭉침: 글자색과 비슷한 색 테두리(흰 글자 + 흰 테두리)는 획이 뭉쳐 하얀 덩어리가 되므로 테두리를 뺀다
 *  ② 대비: 바탕과 대비가 모자란 평면 글자는 흰색·먹색 중 더 잘 읽히는 색으로
 *  ③ 가장자리: 화면 밖으로 나간 평면 글자는 크기를 줄이고 화면 안으로
 * 겹침(입체 물체 ↔ 평면 글자)은 옮길 양을 정하기 어려워 여기서 고치지 않고, 뒤이은 디자인 검수(그림을 보는 AI)에 맡긴다.
 */

const hex = (c: number[]) =>
  `#${c
    .slice(0, 3)
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
const isHex = (c: string | undefined): c is string => Boolean(c && /^#[0-9a-f]{6}$/i.test(c));

export type ShipResult = { layers: Layer[]; fixed: string[]; before: Measure; after: Measure };

export function shipCheck(
  layers: Layer[],
  size: BannerSize,
  spec: SceneSpec | null = null,
): ShipResult {
  const before = measureDesign(spec, layers, size);
  const fixed: string[] = [];
  let out = layers.map((l) => ({ ...l }) as Layer);

  // ① 글자색과 거의 같은 색 테두리 → 빼기
  out = out.map((l) => {
    if (l.kind !== "text" || !l.stroke || l.hollow) return l;
    const fills = l.gradient ? [l.gradient.from, l.gradient.to] : [l.fill];
    if (!isHex(l.stroke) || !fills.every(isHex)) return l;
    if (Math.min(...fills.map((f) => contrast(f, l.stroke!))) >= 1.6) return l;
    fixed.push(`테두리 뭉침: ${flatName(l)}`);
    const t: TextLayer = {
      ...l,
      stroke: undefined,
      strokeWidth: undefined,
      letterSpacing: Math.max(l.letterSpacing ?? 0, Math.round(l.fontSize * 0.02)),
    };
    return t;
  });

  // ② 대비 · ③ 가장자리 (평면 글자만)
  const W = size.width;
  const H = size.height;
  const mid = measureDesign(spec, out, size);
  const named = new Map(out.map((l, i) => [flatName(l), i] as const));
  for (const issue of mid.issues) {
    const i = named.get(issue.a);
    if (i === undefined) continue;
    const l = out[i];
    if (l.kind !== "text" || l.locked) continue;
    if (issue.kind === "contrast") {
      const b = textBox(l);
      const under = colorUnder(out, i, b.x + b.w / 2, b.y + b.h / 2);
      if (!under) continue;
      const bg = hex(under);
      const pick = contrast("#ffffff", bg) >= contrast("#1a1a1a", bg) ? "#ffffff" : "#1a1a1a";
      out[i] = { ...l, fill: pick, gradient: undefined };
      fixed.push(`대비: ${issue.a}`);
    } else if (issue.kind === "edge") {
      // 실제 글자 덩어리(textBox) 기준으로 줄이고, 화면 안으로 옮긴다
      const b = textBox(l);
      const k = Math.max(0.6, Math.min(1, (W * 0.96) / Math.max(1, b.w)));
      const fontSize = Math.round(l.fontSize * k);
      const width = Math.min(l.width, W * 0.96);
      const bw = b.w * k;
      const dx = Math.min(Math.max(b.x, W * 0.02), W - bw - W * 0.02) - b.x;
      const x = Math.min(Math.max(l.x + dx, 0), W - width);
      const y = Math.min(Math.max(l.y, 0), H - b.h * k);
      out[i] = { ...l, x, y, width, fontSize };
      fixed.push(`가장자리: ${issue.a}`);
    }
  }
  return {
    layers: out,
    fixed,
    before,
    after: fixed.length ? measureDesign(spec, out, size) : before,
  };
}
