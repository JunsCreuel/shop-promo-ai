"use client";

import { isRow, type CardLookId, type CardPalette } from "./cardNewsShape";
import { FONT, chip, cover, divider, font, gap, heightOf, insetPhoto, isTag, para, pin, roundRect, rowLine, shade, stack, whitePill, type Block } from "./cardDraw";
import { INK, PAPER, checkRow, drawEnd, drawTypeCard, groupRows } from "./typeCard";

/**
 * 카드뉴스 한 장을 코드로 그린다 — 사진 위에 글을 얹는 방식 (2026-12-01 대표 "원가를 많이 안 잃어먹는 쪽으로" ·
 * "장소 정보 사진은 실제 장소 사진이어야 신뢰도가 높잖아" · "진행해").
 * 사진 = 사용자 사진(또는 사진 없이 · 분위기 사진). 글 = 코드가 쓰므로 틀릴 일이 없고 그림 AI 비용 0원.
 * 사진이 없는 장은 글자가 주인공인 카드로 (typeCard.ts — 2026-12-04 품질 확인: 빈 바탕에 작은 글만 남았음).
 * 짜임 = 대표 여행 레퍼런스 6장 + 정보형 지침 (docs/design/cardnews-refs/README.md). 숫자는 1080 폭 기준 픽셀.
 */

export type CardPhotos = { main?: HTMLImageElement | null; extra?: HTMLImageElement[] };
export type ComposeOpts = { aspect: "4:5" | "1:1"; palette: CardPalette; sample?: boolean };

export async function loadCardFonts(): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  await Promise.all([400, 600, 700, 800].map((w) => document.fonts.load(`${w} 40px ${FONT}`, "가A1").catch(() => null)));
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

/** 한 장 그리기 → JPEG data URL */
export async function composeInfoCard(look: CardLookId, texts: string[], photos: CardPhotos, opts: ComposeOpts): Promise<string> {
  await loadCardFonts();
  const W = 1080;
  const H = opts.aspect === "4:5" ? 1350 : 1080;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const main = photos.main ?? null;
  if (main) drawPhotoCard(g, W, H, look, texts, main, photos.extra ?? [], opts.palette);
  else drawTypeCard(g, W, H, look, texts, opts.palette);
  if (opts.sample) {
    g.fillStyle = "rgba(255,255,255,0.7)";
    font(g, 22, 500);
    g.textAlign = "right";
    g.fillText("예시 이미지", W - 40, H - 34);
  }
  return c.toDataURL("image/jpeg", 0.9);
}

/** 사진 위에 글 (체크 목록 · 글 중심 장은 밝은 바탕에 사진 한 칸) */
function drawPhotoCard(g: CanvasRenderingContext2D, W: number, H: number, look: CardLookId, texts: string[], main: HTMLImageElement, ex: HTMLImageElement[], { accent, deep }: CardPalette) {
  const m = 78; // 가장자리 여백 (약 7%)
  const max = W - m * 2;
  const bottom = 104; // 아래 여백 (약 8%)
  const [t0 = "", t1 = "", ...rest] = texts;
  const white = "#fff";
  const dim = (a: number) => {
    g.fillStyle = `rgba(0,0,0,${a})`;
    g.fillRect(0, 0, W, H);
  };
  const title = (text: string, sizes: number[], align: CanvasTextAlign = "left", lines = 2) => para(g, text, { x: align === "center" ? W / 2 : m, max, sizes, lines, weight: 700, color: white, lh: 1.18, align });
  const line: Block = { h: 2, draw: (y) => divider(g, m, y, max, 1) };
  const rowBlock = (r: string): Block => ({ h: 62, draw: (y) => rowLine(g, r, m, y + 42, 1, accent, 34, max) });
  const fromBottom = (blocks: Block[]) => stack(blocks, H - bottom - heightOf(blocks));

  if (look === "cnlist" || look === "cntext") {
    // 밝은 바탕: 위 제목 → 사진 → 아래 글. 사진이 남는 자리를 채운다 (가운데가 비지 않게)
    g.fillStyle = PAPER;
    g.fillRect(0, 0, W, H);
    const tip = rest.length && rest[rest.length - 1].startsWith("팁") ? rest[rest.length - 1] : "";
    const items = [t1, ...rest].filter((t) => t && t !== tip);
    const y = stack([para(g, t0, { x: m, max, sizes: [64, 56], weight: 700, color: INK, lh: 1.2 })], 96) + 36;
    const foot = [
      ...(look === "cnlist" ? items.map((it) => checkRow(g, it, m, max, deep)) : items.map((it) => para(g, it, { x: m, max, sizes: [40, 36], color: INK, lh: 1.5 }))),
      ...(tip ? [gap(18), para(g, tip, { x: m, max, sizes: [38, 34], weight: 700, color: deep })] : []),
    ];
    const top = H - 90 - heightOf(foot);
    const ph = top - 44 - y;
    g.save();
    roundRect(g, m, y, max, ph, 24);
    g.clip();
    cover(g, main, m, y, max, ph);
    g.restore();
    stack(foot, top);
    return;
  }

  cover(g, main, 0, 0, W, H);
  switch (look) {
    case "cnbigcover": {
      const tags = rest.filter(isTag);
      const sub = rest.filter((t) => !isTag(t));
      // 위 제목 자리를 부드럽게 어둡게 (예전엔 40% 자리에서 뚝 끊긴 띠가 보였음)
      const gr = g.createLinearGradient(0, 0, 0, H * 0.62);
      gr.addColorStop(0, "rgba(0,0,0,0.72)");
      gr.addColorStop(0.5, "rgba(0,0,0,0.6)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, W, H * 0.62);
      shade(g, W, H, 0.5, 0.8);
      const y = chip(g, t0, m, 88, 1, accent) + 30;
      stack([title(t1, [104, 92, 80])], y);
      if (ex[0]) insetPhoto(g, ex[0], W * 0.62, H * 0.35, W * 0.3, W * 0.3, 1);
      if (ex[1]) insetPhoto(g, ex[1], W * 0.44, H * 0.5, W * 0.32, W * (H > W ? 0.32 : 0.24), 1);
      const words = tags.join(" ").split(/\s+/).filter(isTag).slice(0, 3);
      fromBottom([
        ...(sub[0]
          ? [
              {
                h: 66,
                draw: (yy: number) => {
                  pin(g, m + 14, yy + 18, 1, accent);
                  stack([para(g, sub[0], { x: m + 50, max: max - 50, sizes: [44, 38, 34], lines: 1, weight: 600, color: white })], yy - 4);
                },
              },
            ]
          : []),
        line,
        ...(words.length
          ? [
              gap(34),
              {
                h: 72,
                draw: (yy: number) => {
                  let x = m;
                  font(g, 32, 600);
                  for (const w of words) {
                    const tw = g.measureText(w).width + 56;
                    if (x + tw > W - m) break;
                    g.strokeStyle = "rgba(255,255,255,0.85)";
                    g.lineWidth = 2;
                    roundRect(g, x, yy, tw, 72, 36);
                    g.stroke();
                    g.fillStyle = white;
                    g.textAlign = "left";
                    g.textBaseline = "middle";
                    g.fillText(w, x + 28, yy + 37);
                    g.textBaseline = "alphabetic";
                    x += tw + 16;
                  }
                },
              },
            ]
          : []),
      ]);
      break;
    }
    case "cnspot": {
      const rows = rest.filter(isRow);
      const sub = rest.filter((t) => !isRow(t));
      shade(g, W, H, 0.3, 0.88);
      chip(g, t0, m, 76, 1, accent);
      fromBottom([title(t1, [96, 84, 72]), ...(sub[0] ? [gap(6), para(g, sub[0], { x: m, max, sizes: [46, 40], weight: 600, color: white })] : []), ...(rows.length ? [gap(26), line, gap(26), ...rows.map(rowBlock)] : [])]);
      break;
    }
    case "cnduo": {
      const groups = groupRows(rest);
      dim(0.5);
      chip(g, t0, m, 76, 1, accent);
      const [a, b] = groups;
      const ph = H > W ? W * 0.34 : W * 0.24;
      if (ex[0]) insetPhoto(g, ex[0], m + 40, 190, W * 0.46, ph, 1, 24);
      if (ex[1]) insetPhoto(g, ex[1], W * 0.46, 190 + ph * 0.76, W * 0.44, ph, 1, 24);
      if (a && ex[0]) whitePill(g, a.name, m + 40 + 20, 190 + ph - 90, 1, 32);
      if (b && ex[1]) whitePill(g, b.name, W * 0.46 + 20, 190 + ph * 1.76 - 90, 1, 32);
      const col = max / 2;
      const rowsN = Math.max(0, ...groups.slice(0, 2).map((x) => Math.min(2, x.rows.length)));
      fromBottom([
        title(t1, [80, 68, 58]),
        gap(24),
        line,
        gap(22),
        {
          h: 58 + rowsN * 56,
          draw: (y) =>
            groups.slice(0, 2).forEach((grp, i) => {
              const x = m + i * col;
              stack([para(g, grp.name, { x, max: col - 30, sizes: [40, 34, 30], lines: 1, weight: 700, color: white })], y);
              grp.rows.slice(0, 2).forEach((r, k) => rowLine(g, r, x, y + 98 + k * 56, 1, accent, 30, col - 30));
            }),
        },
      ]);
      break;
    }
    case "cnevent": {
      const prize = rest.filter((t) => t.trim().startsWith("경품"));
      const steps = rest.filter((t) => !t.trim().startsWith("경품"));
      shade(g, W, H, 0.25, 0.88);
      chip(g, t0, m, 76, 1, accent);
      fromBottom([title(t1, [92, 80, 70]), gap(24), ...steps.map((st) => para(g, st, { x: m, max, sizes: [38, 34], color: white, lh: 1.55 })), ...(prize[0] ? [gap(24), line, gap(22), rowBlock(prize[0])] : [])]);
      break;
    }
    case "cnclose":
    case "cnsummary":
    case "cnshop":
      dim(look === "cnsummary" ? 0.62 : 0.46);
      drawEnd(g, W, H, look, texts, accent);
      break;
    case "cncover": {
      shade(g, W, H, 0.5, 0.85);
      const tags = [t1, ...rest].filter(isTag);
      fromBottom([title(t0, [84, 74, 66]), ...(tags[0] ? [gap(20), para(g, tags.join(" "), { x: m, max, sizes: [32], lines: 1, color: "rgba(255,255,255,0.8)" })] : [])]);
      break;
    }
    case "cninner": {
      shade(g, W, H, 0.35, 0.9);
      const tip = rest.length && rest[rest.length - 1].startsWith("팁") ? rest[rest.length - 1] : "";
      const lines = [t1, ...rest].filter((t) => t && t !== tip);
      const center = { x: W / 2, max, align: "center" as const };
      fromBottom([title(t0, [66, 58], "center"), gap(18), ...lines.map((l) => para(g, l, { ...center, sizes: [40, 36], color: white, lh: 1.5 })), ...(tip ? [gap(14), para(g, tip, { ...center, sizes: [38, 34], weight: 600, color: "#f2c96b" })] : [])]);
      break;
    }
  }
}
