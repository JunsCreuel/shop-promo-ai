"use client";

import { contrast, type Frame } from "./cardPage";
import type { Ctx } from "./cardDraw";

/**
 * 한 벌의 배경 처리를 캔버스에 그린다 (그림 AI 0원). composePage.drawCard 가 부른다:
 * under = 바탕 위 · 사진 아래 (모눈 · 큰 쪽 번호 · 찢은 띠 · 종이 결), over = 사진 위 · 글 아래 (창 틀 · 테이프 · 찢긴 사진 끝 · 쪽 번호).
 * 글은 늘 M(88) 안쪽에 놓이므로 장식은 여백이나 글이 읽히는 옅은 색으로만 글 뒤를 지난다 (창 화면만 글 칸 위쪽을 내림 — frameTop).
 */

type Pal = { paper: string; deep: string; accent: string };
/** photo = 이 장에서 사진이 차지하는 꼴. cut = 사진과 글이 나뉘는 줄 (half 일 때) */
export type FrameAt = {
  g: Ctx;
  W: number;
  H: number;
  frame: Frame;
  tone: string;
  pal: Pal;
  bg: string;
  font: string;
  index: number;
  total: number;
  photo: "none" | "full" | "half" | "inset";
  cut?: { y: number; photoBelow: boolean };
};

const WIN = { m: 36, bar: 64, r: 30 };
/** 글 칸 위쪽 여백 (창 화면은 머리줄 아래부터) */
export const frameTop = (frame: Frame | undefined, m: number) =>
  frame === "window" ? WIN.m + WIN.bar + 56 : m;

const isLight = (c: string) => contrast(c, "#000000") > contrast(c, "#ffffff");
/** 바탕 위에 옅게 얹는 색 (밝은 바탕엔 검정, 짙은 바탕엔 흰색) */
const veil = (bg: string, a: number) =>
  isLight(bg) ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`;
const ink = (bg: string) => (isLight(bg) ? "#1c1c1c" : "#ffffff");
/** 강조색이 바탕과 같으면 짙은 색으로 */
const markOn = (f: FrameAt) => (f.tone === "accent" ? f.pal.deep : f.pal.accent);

/** 장마다 같은 결이 나오게 정한 순서의 난수 */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let grainTile: HTMLCanvasElement | null = null;
/** 인쇄한 종이 같은 옅은 결 */
function grain(g: Ctx, W: number, H: number, a: number) {
  if (!grainTile) {
    grainTile = document.createElement("canvas");
    grainTile.width = grainTile.height = 180;
    const t = grainTile.getContext("2d")!;
    const img = t.createImageData(180, 180);
    const rnd = seeded(7);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = rnd() < 0.5 ? 0 : 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = Math.round(rnd() * 255);
    }
    t.putImageData(img, 0, 0);
  }
  const p = g.createPattern(grainTile, "repeat");
  if (!p) return;
  g.save();
  g.globalAlpha = a;
  g.fillStyle = p;
  g.fillRect(0, 0, W, H);
  g.restore();
}

/** 찢긴 끝: x 를 따라 들쭉날쭉한 y 들 */
function tornEdge(W: number, y: number, seed: number): [number, number][] {
  const rnd = seeded(seed);
  const pts: [number, number][] = [];
  for (let x = -10; x <= W + 16; x += 14 + rnd() * 10)
    pts.push([x, y + Math.sin(x / 140 + seed) * 7 + (rnd() - 0.5) * 16]);
  return pts;
}
/** 찢긴 끝에서 to 까지 칠한다. rim = 종이 속살이 보이는 흰 테 (shift 만큼 끝 너머로) */
function tornFill(
  g: Ctx,
  pts: [number, number][],
  to: number,
  color: string,
  rim: string | null,
  shift: number,
) {
  const up = to < pts[0][1];
  const fill = (dy: number, c: string, shadow: boolean) => {
    g.save();
    if (shadow) {
      g.shadowColor = "rgba(0,0,0,0.18)";
      g.shadowBlur = 14;
      g.shadowOffsetY = up ? 4 : -4;
    }
    g.beginPath();
    g.moveTo(pts[0][0], to);
    for (const [x, y] of pts) g.lineTo(x, y + dy);
    g.lineTo(pts[pts.length - 1][0], to);
    g.closePath();
    g.fillStyle = c;
    g.fill();
    g.restore();
  };
  if (rim) fill(shift, rim, true);
  fill(0, color, !rim);
}

export function frameUnder(f: FrameAt) {
  const { g, W, H, bg, frame, photo } = f;
  if (photo === "full") return;
  if (frame === "grid") {
    g.save();
    g.strokeStyle = veil(bg, 0.075);
    g.lineWidth = 1.5;
    g.beginPath();
    for (let x = 54; x < W; x += 54) {
      g.moveTo(x, 0);
      g.lineTo(x, H);
    }
    for (let y = 54; y < H; y += 54) {
      g.moveTo(0, y);
      g.lineTo(W, y);
    }
    g.stroke();
    // 노트 왼쪽 여백 줄
    g.fillStyle = markOn(f);
    g.fillRect(52, 0, 4, H);
    g.restore();
  }
  if (frame === "window" && f.tone === "deep") {
    g.fillStyle = "rgba(255,255,255,0.07)";
    g.fillRect(0, 0, W, H);
  }
  if (frame === "torn" && photo === "none" && f.tone !== "sheet") {
    const band =
      f.tone === "paper"
        ? f.pal.accent
        : f.tone === "accent"
          ? f.pal.paper
          : "rgba(255,255,255,0.1)";
    tornFill(
      g,
      tornEdge(W, H * 0.32, f.index + 3),
      -20,
      band,
      f.tone === "deep" ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.92)",
      7,
    );
  }
  if (frame === "ghost") {
    g.save();
    g.font = `800 ${Math.round(H * 0.5)}px ${f.font}`;
    g.textAlign = "right";
    g.textBaseline = "alphabetic";
    g.fillStyle = veil(bg, isLight(bg) ? 0.06 : 0.08);
    g.fillText(String(f.index + 1).padStart(2, "0"), W + 30, H + H * 0.06);
    g.restore();
  }
  grain(g, W, H, isLight(bg) ? 0.05 : 0.07);
}

export function frameOver(f: FrameAt) {
  const { g, W, H, bg, frame, photo } = f;
  const many = f.total > 1;
  const count = `${f.index + 1} / ${f.total}`;
  if (frame === "window") {
    const { m, bar, r } = WIN;
    g.save();
    // 창 밖 = 짙은 색 테
    g.beginPath();
    g.rect(0, 0, W, H);
    g.roundRect(m, m, W - m * 2, H - m * 2, r);
    g.fillStyle = f.pal.deep;
    g.fill("evenodd");
    // 머리줄
    g.beginPath();
    g.roundRect(m, m, W - m * 2, bar, [r, r, 0, 0]);
    g.fillStyle = photo === "none" ? veil(bg, 0.07) : "rgba(255,255,255,0.9)";
    g.fill();
    const line = photo === "none" ? ink(bg) : "#1c1c1c";
    g.fillStyle = photo === "none" ? veil(bg, 0.28) : "rgba(0,0,0,0.2)";
    g.fillRect(m, m + bar - 2, W - m * 2, 2);
    const cy = m + bar / 2;
    [f.pal.accent, "#ffffff", ""].forEach((c, i) => {
      g.beginPath();
      g.arc(m + 40 + i * 32, cy, 9, 0, Math.PI * 2);
      if (c) {
        g.fillStyle = c;
        g.fill();
      }
      g.lineWidth = 2;
      g.strokeStyle = line;
      g.stroke();
    });
    if (many) {
      g.font = `600 24px ${f.font}`;
      g.textAlign = "right";
      g.textBaseline = "middle";
      g.fillStyle = line;
      g.globalAlpha = 0.6;
      g.fillText(count, W - m - 30, cy + 1);
    }
    g.restore();
    return;
  }
  if (frame === "torn" && photo === "half" && f.cut) {
    // 사진 끝을 종이가 찢겨 나간 모양으로
    const { y, photoBelow } = f.cut;
    const edge = y + (photoBelow ? 10 : -10);
    tornFill(
      g,
      tornEdge(W, edge, f.index + 11),
      photoBelow ? edge - 50 : edge + 50,
      bg,
      "rgba(255,255,255,0.92)",
      photoBelow ? 7 : -7,
    );
  }
  if (frame === "tape") {
    // 위 가운데에 살짝 비뚤게 붙인 반투명 테이프 (글 칸 88 위 여백 안)
    const color = f.tone === "accent" ? f.pal.paper : f.pal.accent;
    const rnd = seeded(f.index + 21);
    const piece = (cx: number, cy: number, turn: number) => {
      const L = 280;
      const T = 62;
      g.save();
      g.translate(cx, cy);
      g.rotate(turn + (rnd() - 0.5) * 0.12);
      g.beginPath();
      g.moveTo(-L / 2, -T / 2);
      g.lineTo(L / 2, -T / 2);
      for (let i = 1; i <= 6; i++) g.lineTo(L / 2 + (i % 2 ? 7 : 0), -T / 2 + (T * i) / 6);
      g.lineTo(-L / 2, T / 2);
      for (let i = 1; i <= 6; i++) g.lineTo(-L / 2 - (i % 2 ? 7 : 0), T / 2 - (T * i) / 6);
      g.closePath();
      g.shadowColor = "rgba(0,0,0,0.14)";
      g.shadowBlur = 8;
      g.shadowOffsetY = 3;
      g.globalAlpha = 0.82;
      g.fillStyle = color;
      g.fill();
      g.restore();
    };
    piece(W / 2, 30, -0.035);
  }
  if (frame === "ghost") {
    // 시리즈 표시: 왼쪽 위 짧은 막대
    g.fillStyle = photo === "full" ? "#ffffff" : markOn(f);
    g.beginPath();
    g.roundRect(88, 44, 72, 10, 5);
    g.fill();
    return;
  }
  if (many) {
    g.save();
    g.font = `600 24px ${f.font}`;
    g.textAlign = "right";
    g.textBaseline = "alphabetic";
    const onPhoto = photo === "full" || (photo === "half" && f.cut?.photoBelow);
    g.fillStyle = onPhoto ? "rgba(255,255,255,0.8)" : veil(bg, 0.5);
    g.fillText(count, W - 88, H - 38);
    g.restore();
  }
}
