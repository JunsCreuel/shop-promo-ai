import type { BannerSize } from "../banner-editor/templates";
import type { LayoutPlan } from "../auto-banner/layoutPlan";
import type { SceneFont } from "./spec";

/**
 * 3D 마무리 렌더의 브라우저 쪽 (2026-11-12): 밑그림에서 이미지 AI 에 보낼 부분을 잘라 내고, 받은 그림을 배너 전체 바탕에 얹는다.
 * 세로 배너(X배너)는 윗부분 9:16 만 보낸다 (글자를 크게 보내야 모양이 지켜진다). 받은 그림 아래쪽은 서서히 사라지게 해서 정보 칸 배경과 잇고,
 * AI 가 배경색을 조금 바꿨으면 아래 배경을 그만큼 옮겨 이음매가 보이지 않게 한다.
 * 포스터·정사각은 화면 전체(3:4 · 1:1)를 보낸다. 가로 현수막은 아직 하지 않는다 (밑그림 그대로).
 */

export type FinishAspect = "9:16" | "3:4" | "1:1";
export type FinishRegion = { h: number; aspect: FinishAspect; fade: boolean };
export type FinishStyle = "balloon" | "glossy" | "clay";

export function finishRegion(size: BannerSize): FinishRegion | null {
  const W = size.width;
  const H = size.height;
  if (W / H > 1.6) return null;
  if (H / W >= 2) return { h: Math.round((W * 16) / 9), aspect: "9:16", fade: true };
  if (H / W < 1.2) return { h: Math.min(H, W), aspect: "1:1", fade: H > W };
  const h = Math.min(H, Math.round((W * 4) / 3));
  return { h, aspect: "3:4", fade: false };
}

/** 제목 글꼴에 어울리는 마무리 재질: 말랑한 글꼴은 풍선, 굵고 각진 글꼴은 매끈한 플라스틱 (획이 많은 글자가 뭉개지지 않게) */
export const styleForFont = (font: SceneFont): FinishStyle => (font === "bubble" || font === "bagel" ? "balloon" : "glossy");

const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(/^#[0-9a-f]{6}$/i.test(hex) ? hex.slice(1) : "ffffff", 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const css = (c: number[]) => `rgb(${c.map((v) => Math.max(0, Math.min(255, Math.round(v)))).join(",")})`;
/** 배너 바탕 그라데이션의 y 자리 색 */
const bgAt = (plan: LayoutPlan, y: number, H: number) => rgb(plan.bg).map((v, i) => v + (rgb(plan.bg2 || plan.bg)[i] - v) * Math.max(0, Math.min(1, y / H)));

const load = (src: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => no(new Error("image"));
    im.src = src;
  });
function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, g: c.getContext("2d")! };
}
function backdrop(g: CanvasRenderingContext2D, plan: LayoutPlan, size: BannerSize, h: number) {
  const grad = g.createLinearGradient(0, 0, 0, size.height);
  grad.addColorStop(0, plan.bg);
  grad.addColorStop(1, plan.bg2 || plan.bg);
  g.fillStyle = grad;
  g.fillRect(0, 0, size.width, h);
}

/** 배경 + 3D 장면(투명 PNG, 화면 전체 크기)에서 보낼 부분만 잘라 JPEG 로 */
export async function keyVisual(scene: string, plan: LayoutPlan, size: BannerSize, region: FinishRegion): Promise<string> {
  const { c, g } = canvas(size.width, region.h);
  backdrop(g, plan, size, region.h);
  g.drawImage(await load(scene), 0, 0);
  return c.toDataURL("image/jpeg", 0.92);
}

/** 받은 그림을 배너 전체 크기 바탕에 얹어 한 장으로 (장면 레이어에 그대로 넣는다) */
export async function mergeFinish(ai: string, plan: LayoutPlan, size: BannerSize, region: FinishRegion): Promise<string> {
  const W = size.width;
  const H = size.height;
  const top = canvas(W, region.h);
  top.g.drawImage(await load(ai), 0, 0, W, region.h);
  const out = canvas(W, H);
  backdrop(out.g, plan, size, H);

  if (region.fade && region.h < H) {
    // AI 가 바꾼 배경색만큼 아래 배경을 옮긴다: 받은 그림 아래 가장자리(양옆 여백)의 색과 원래 배경색의 차이
    const y0 = Math.round(region.h * 0.94);
    const rows = Math.max(1, Math.round(region.h * 0.03));
    const band = Math.max(4, Math.round(W * 0.05));
    const pick = (x: number) => {
      const d = top.g.getImageData(x, y0, band, rows).data;
      const s = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k];
      return s.map((v) => v / (d.length / 4));
    };
    const a = pick(Math.round(W * 0.02));
    const b = pick(Math.round(W * 0.93));
    // 두 가장자리 색이 비슷할 때만 믿는다 (한쪽에 소품이 걸쳐 있으면 배경색이 아니다)
    const near = a.every((v, i) => Math.abs(v - b[i]) < 26);
    const seen = near ? a.map((v, i) => (v + b[i]) / 2) : null;
    if (seen) {
      const base = bgAt(plan, y0 + rows / 2, H);
      const delta = seen.map((v, i) => Math.max(-70, Math.min(70, v - base[i])));
      const from = Math.round(region.h * 0.86);
      const grad = out.g.createLinearGradient(0, from, 0, H);
      for (let i = 0; i <= 10; i++) {
        const y = from + ((H - from) * i) / 10;
        // 이음매에서는 받은 그림 색 그대로, 아래로 갈수록 원래 배경색에 가깝게
        const k = 1 - 0.6 * (i / 10);
        grad.addColorStop(i / 10, css(bgAt(plan, y, H).map((v, j) => v + delta[j] * k)));
      }
      out.g.fillStyle = grad;
      out.g.fillRect(0, from, W, H - from);
    }
    top.g.globalCompositeOperation = "destination-in";
    const fade = top.g.createLinearGradient(0, 0, 0, region.h);
    fade.addColorStop(0, "rgba(0,0,0,1)");
    fade.addColorStop(0.92, "rgba(0,0,0,1)");
    fade.addColorStop(1, "rgba(0,0,0,0)");
    top.g.fillStyle = fade;
    top.g.fillRect(0, 0, W, region.h);
  }
  out.g.drawImage(top.c, 0, 0);
  return out.c.toDataURL("image/jpeg", 0.92);
}
