"use client";

import { isRow, type CardLookId } from "./cardNewsShape";

/**
 * 카드뉴스 한 장을 코드로 그린다 — 사진 위에 글을 얹는 방식 (2026-12-01 대표 "원가를 많이 안 잃어먹는 쪽으로" ·
 * "장소 정보 사진은 실제 장소 사진이어야 신뢰도가 높잖아" · "진행해").
 * 사진 = 사용자 사진(또는 사진 없이 · 분위기 사진). 글 = 코드가 쓰므로 틀릴 일이 없고 그림 AI 비용 0원.
 * 짜임 = 대표 여행 레퍼런스 6장 + 정보형 지침 (docs/design/cardnews-refs/README.md). 숫자는 1080 폭 기준 픽셀.
 */

export type CardPhotos = { main?: HTMLImageElement | null; extra?: HTMLImageElement[] };
export type ComposeOpts = { aspect: "4:5" | "1:1"; accent?: string; bg?: string; sample?: boolean };

const FONT = '"Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif';
const DEFAULT_ACCENT = "#a3b46b";
const DEFAULT_BG = "#2f3a2f";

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

type Ctx = CanvasRenderingContext2D;

function cover(g: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / s;
  const sh = h / s;
  g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}

function shade(g: Ctx, W: number, H: number, from: number, alpha: number) {
  const gr = g.createLinearGradient(0, H * from, 0, H);
  gr.addColorStop(0, "rgba(0,0,0,0)");
  gr.addColorStop(1, `rgba(0,0,0,${alpha})`);
  g.fillStyle = gr;
  g.fillRect(0, H * from, W, H * (1 - from));
}

function font(g: Ctx, px: number, weight = 700) {
  g.font = `${weight} ${Math.round(px)}px ${FONT}`;
}

/** 띄어쓰기에서 줄을 나눈다 (낱말이 너무 길면 글자에서) */
function wrap(g: Ctx, text: string, max: number, maxLines = 2): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (g.measureText(next).width <= max || !cur) cur = next;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, maxLines);
}

function textLines(g: Ctx, lines: string[], x: number, y: number, lh: number, align: CanvasTextAlign = "left") {
  g.textAlign = align;
  g.textBaseline = "alphabetic";
  lines.forEach((l, i) => g.fillText(l, x, y + i * lh));
  return y + lines.length * lh;
}

function roundRect(g: Ctx, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/** 강조색 알약 + 폴더 아이콘 (시리즈 칩) */
function chip(g: Ctx, text: string, x: number, y: number, s: number, accent: string, align: "left" | "center" = "left") {
  font(g, 30 * s, 600);
  const tw = g.measureText(text).width;
  const icon = 34 * s;
  const w = tw + icon + 64 * s;
  const h = 64 * s;
  const left = align === "center" ? x - w / 2 : x;
  g.fillStyle = accent;
  roundRect(g, left, y, w, h, h / 2);
  g.fill();
  // 폴더 아이콘
  g.fillStyle = "#fff";
  const fx = left + 26 * s;
  const fy = y + h / 2 - 11 * s;
  g.beginPath();
  g.moveTo(fx, fy);
  g.lineTo(fx + 12 * s, fy);
  g.lineTo(fx + 16 * s, fy + 4 * s);
  g.lineTo(fx + 32 * s, fy + 4 * s);
  g.lineTo(fx + 32 * s, fy + 24 * s);
  g.lineTo(fx, fy + 24 * s);
  g.closePath();
  g.fill();
  g.fillStyle = "#fff";
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillText(text, fx + icon + 10 * s, y + h / 2 + 1);
  g.textBaseline = "alphabetic";
  return y + h;
}

function divider(g: Ctx, x: number, y: number, w: number, s: number) {
  g.fillStyle = "rgba(255,255,255,0.55)";
  g.fillRect(x, y, w, Math.max(1, 2 * s));
}

/** 점 + 강조색 이름표 + 흰 값 */
function rowLine(g: Ctx, line: string, x: number, y: number, s: number, accent: string, px = 32) {
  const [label, ...rest] = line.trim().split(/\s+/);
  g.fillStyle = accent;
  g.beginPath();
  g.arc(x + 7 * s, y - px * s * 0.33, 7 * s, 0, Math.PI * 2);
  g.fill();
  font(g, px * s, 600);
  g.textAlign = "left";
  g.fillText(label, x + 26 * s, y);
  const lw = g.measureText(label).width;
  font(g, px * s, 500);
  g.fillStyle = "#fff";
  g.fillText(rest.join(" "), x + 26 * s + lw + 18 * s, y);
}

function pin(g: Ctx, x: number, y: number, s: number, accent: string) {
  g.fillStyle = accent;
  g.beginPath();
  g.arc(x, y, 14 * s, Math.PI, 0);
  g.lineTo(x, y + 26 * s);
  g.closePath();
  g.fill();
  g.fillStyle = "rgba(0,0,0,0.35)";
  g.beginPath();
  g.arc(x, y, 5 * s, 0, Math.PI * 2);
  g.fill();
}

function insetPhoto(g: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number, s: number, r = 0) {
  g.save();
  g.shadowColor = "rgba(0,0,0,0.35)";
  g.shadowBlur = 24 * s;
  g.fillStyle = "#fff";
  roundRect(g, x - 6 * s, y - 6 * s, w + 12 * s, h + 12 * s, r ? r + 6 * s : 0);
  g.fill();
  g.restore();
  g.save();
  roundRect(g, x, y, w, h, r);
  g.clip();
  cover(g, img, x, y, w, h);
  g.restore();
}

function whitePill(g: Ctx, text: string, x: number, y: number, s: number, px = 32, color = "#222") {
  font(g, px * s, 600);
  const w = g.measureText(text).width + 56 * s;
  const h = px * s + 34 * s;
  g.fillStyle = "#fff";
  roundRect(g, x, y, w, h, h / 2);
  g.fill();
  g.fillStyle = color;
  g.textBaseline = "middle";
  g.textAlign = "left";
  g.fillText(text, x + 28 * s, y + h / 2 + 1);
  g.textBaseline = "alphabetic";
  return w;
}

function isTag(t: string) {
  return t.trim().startsWith("#");
}

/** 한 장 그리기 → JPEG data URL */
export async function composeInfoCard(look: CardLookId, texts: string[], photos: CardPhotos, opts: ComposeOpts): Promise<string> {
  await loadCardFonts();
  const W = 1080;
  const H = opts.aspect === "4:5" ? 1350 : 1080;
  const s = 1;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const accent = opts.accent ?? DEFAULT_ACCENT;
  const m = 78; // 가장자리 여백 (약 7%)
  const main = photos.main ?? null;
  // 바탕: 사진 꽉 또는 단색 (사진 없는 장 = 글 중심)
  g.fillStyle = opts.bg ?? DEFAULT_BG;
  g.fillRect(0, 0, W, H);
  if (main && look !== "cnlist" && look !== "cntext") cover(g, main, 0, 0, W, H);
  const [t0 = "", t1 = "", ...rest] = texts;
  g.fillStyle = "#fff";

  switch (look) {
    case "cnbigcover": {
      const tags = rest.filter(isTag);
      const sub = rest.filter((t) => !isTag(t));
      if (main) shade(g, W, H, 0.45, 0.75);
      g.fillStyle = "rgba(0,0,0,0.18)";
      g.fillRect(0, 0, W, H * 0.4);
      const y = chip(g, t0, m, 96, s, accent) + 40;
      g.fillStyle = "#fff";
      font(g, 104, 700);
      textLines(g, wrap(g, t1, W - m * 2, 2), m, y + 100, 122);
      const ex = photos.extra ?? [];
      if (ex[0]) insetPhoto(g, ex[0], W * 0.62, H * 0.33, W * 0.3, W * 0.3, s);
      if (ex[1]) insetPhoto(g, ex[1], W * 0.44, H * 0.48, W * 0.32, W * 0.34, s);
      let by = H - 270;
      if (sub[0]) {
        pin(g, m + 14, by - 22, s, accent);
        g.fillStyle = "#fff";
        font(g, 44, 600);
        g.textAlign = "left";
        g.fillText(sub[0], m + 50, by);
        by += 40;
      }
      divider(g, m, by, W - m * 2, s);
      by += 36;
      if (tags[0]) {
        const words = tags.join(" ").split(/\s+/).filter(isTag).slice(0, 3);
        let x = m;
        font(g, 32, 600);
        for (const w of words) {
          const tw = g.measureText(w).width + 56;
          g.strokeStyle = "rgba(255,255,255,0.85)";
          g.lineWidth = 2;
          roundRect(g, x, by, tw, 72, 36);
          g.stroke();
          g.fillStyle = "#fff";
          g.textBaseline = "middle";
          g.fillText(w, x + 28, by + 37);
          g.textBaseline = "alphabetic";
          x += tw + 16;
        }
      }
      break;
    }
    case "cnspot": {
      const rows = rest.filter(isRow);
      const sub = rest.filter((t) => !isRow(t));
      if (main) shade(g, W, H, 0.35, 0.8);
      chip(g, t0, m, 76, s, accent);
      const rowsH = rows.length * 64;
      let y = H - 110 - rowsH - 60 - (sub[0] ? 70 : 0) - 110;
      g.fillStyle = "#fff";
      font(g, 96, 700);
      y = textLines(g, wrap(g, t1, W - m * 2, 1), m, y + 96, 110);
      if (sub[0]) {
        font(g, 46, 600);
        y = textLines(g, [sub[0]], m, y + 6, 60);
      }
      y += 24;
      divider(g, m, y, W - m * 2, s);
      y += 76;
      for (const r of rows) {
        rowLine(g, r, m, y, s, accent, 34);
        y += 64;
      }
      break;
    }
    case "cnduo": {
      const groups: { name: string; rows: string[] }[] = [];
      for (const t of rest) {
        if (isRow(t) && groups.length) groups[groups.length - 1].rows.push(t);
        else groups.push({ name: t, rows: [] });
      }
      if (main) {
        g.fillStyle = "rgba(0,0,0,0.45)";
        g.fillRect(0, 0, W, H);
      }
      chip(g, t0, m, 76, s, accent);
      const ex = photos.extra ?? [];
      const [a, b] = groups;
      if (ex[0]) insetPhoto(g, ex[0], m + 40, 200, W * 0.46, W * 0.34, s, 24);
      if (ex[1]) insetPhoto(g, ex[1], W * 0.46, 200 + W * 0.26, W * 0.44, W * 0.34, s, 24);
      if (a && ex[0]) whitePill(g, a.name, m + 40 + W * 0.46 - 160, 200 + W * 0.34 * 0.55, s, 32);
      if (b && ex[1]) whitePill(g, b.name, W * 0.46 - 60, 200 + W * 0.26 + W * 0.34 * 0.6, s, 32);
      let y = H - 400;
      g.fillStyle = "#fff";
      font(g, 84, 700);
      y = textLines(g, wrap(g, t1, W - m * 2, 2), m, y, 96);
      y = Math.max(y, H - 260) - 30;
      divider(g, m, y, W - m * 2, s);
      y += 70;
      const colW = (W - m * 2) / 2;
      [a, b].forEach((grp, i) => {
        if (!grp) return;
        const x = m + i * colW;
        g.fillStyle = "#fff";
        font(g, 38, 700);
        g.textAlign = "left";
        g.fillText(grp.name, x, y);
        grp.rows.slice(0, 2).forEach((r, k) => rowLine(g, r, x, y + 64 + k * 56, s, accent, 30));
      });
      break;
    }
    case "cnevent": {
      const prize = rest.filter((t) => t.trim().startsWith("경품"));
      const steps = rest.filter((t) => !t.trim().startsWith("경품"));
      if (main) shade(g, W, H, 0.3, 0.85);
      chip(g, t0, m, 76, s, accent);
      let y = H - 150 - steps.length * 58 - (prize.length ? 110 : 0) - 230;
      g.fillStyle = "#fff";
      font(g, 92, 700);
      y = textLines(g, wrap(g, t1, W - m * 2, 2), m, y + 92, 108) + 24;
      font(g, 34, 500);
      for (const st of steps) {
        g.fillStyle = "#fff";
        g.fillText(st, m, y + 34);
        y += 58;
      }
      if (prize[0]) {
        y += 20;
        divider(g, m, y, W - m * 2, s);
        rowLine(g, prize[0], m, y + 72, s, accent, 34);
      }
      break;
    }
    case "cnclose": {
      if (main) {
        g.fillStyle = "rgba(0,0,0,0.38)";
        g.fillRect(0, 0, W, H);
      }
      const [cta, account] = rest;
      let y = H * 0.3;
      if (t0) y = chip(g, t0, W / 2, y, s, accent, "center") + 30;
      g.fillStyle = "#fff";
      font(g, 92, 700);
      textLines(g, wrap(g, t1, W - m * 2, 2), W / 2, y + 96, 112, "center");
      let by = H - 260;
      if (cta) {
        g.fillStyle = accent;
        roundRect(g, W / 2 - 34, by - 70, 68, 56, 12);
        g.fill();
        g.fillStyle = "#fff";
        font(g, 34, 700);
        g.textAlign = "center";
        g.fillText("♥", W / 2, by - 30);
        font(g, 38, 600);
        g.fillText(cta, W / 2, by + 30);
        by += 70;
      }
      if (account) {
        divider(g, m * 2, by, W - m * 4, s);
        font(g, 32, 500);
        g.fillStyle = "#fff";
        g.textAlign = "center";
        g.fillText(account, W / 2, by + 60);
      }
      break;
    }
    case "cncover": {
      if (main) shade(g, W, H, 0.55, 0.8);
      const tags = [t1, ...rest].filter(isTag);
      let y = H - 110 - (tags.length ? 50 : 0) - 140;
      g.fillStyle = "#fff";
      font(g, 70, 700);
      y = textLines(g, wrap(g, t0, W - m * 2, 2), m, y, 84);
      if (tags[0]) {
        font(g, 30, 500);
        g.fillStyle = "rgba(255,255,255,0.75)";
        g.fillText(tags.join(" "), m, y + 16);
      }
      break;
    }
    case "cninner": {
      if (main) shade(g, W, H, 0.45, 0.85);
      const tip = rest.length && rest[rest.length - 1].startsWith("팁") ? rest[rest.length - 1] : "";
      const body = [t1, ...rest].filter((t) => t && t !== tip);
      let y = H - 100 - body.length * 56 - (tip ? 64 : 0) - 70;
      g.fillStyle = "#fff";
      font(g, 56, 700);
      y = textLines(g, wrap(g, t0, W - m * 2, 2), W / 2, y, 68, "center") + 14;
      font(g, 34, 500);
      y = textLines(g, body, W / 2, y + 30, 56, "center");
      if (tip) {
        g.fillStyle = "#f2c96b";
        textLines(g, [tip], W / 2, y + 22, 56, "center");
      }
      break;
    }
    case "cnlist": {
      g.fillStyle = "#f3efe6";
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#222";
      font(g, 62, 700);
      let y = textLines(g, wrap(g, t0, W - m * 2, 2), m, 170, 76);
      if (main) {
        const ph = H * 0.34;
        g.save();
        roundRect(g, m, y + 30, W - m * 2, ph, 28);
        g.clip();
        cover(g, main, m, y + 30, W - m * 2, ph);
        g.restore();
        y += ph + 30;
      }
      const items = [t1, ...rest].filter(Boolean);
      const boxH = items.length * 70 + 60;
      // 사진 없는 체크 목록 장은 상자를 제목 바로 아래로 (시험: 가운데가 비어 보였음)
      const by = main ? Math.max(y + 50, H - boxH - 90) : y + 70;
      g.fillStyle = "#fff";
      g.save();
      g.shadowColor = "rgba(0,0,0,0.08)";
      g.shadowBlur = 20;
      roundRect(g, m, by, W - m * 2, boxH, 28);
      g.fill();
      g.restore();
      items.forEach((it, i) => {
        const iy = by + 72 + i * 70;
        g.strokeStyle = accent;
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(m + 44, iy - 14);
        g.lineTo(m + 58, iy);
        g.lineTo(m + 84, iy - 30);
        g.stroke();
        g.fillStyle = "#222";
        font(g, 36, 500);
        g.textAlign = "left";
        g.fillText(it, m + 110, iy);
      });
      break;
    }
    case "cntext": {
      g.fillStyle = "#efe7da";
      g.fillRect(0, 0, W, H);
      if (main) cover(g, main, 0, H * 0.75, W, H * 0.25);
      const tip = rest.length && rest[rest.length - 1].startsWith("팁") ? rest[rest.length - 1] : "";
      const body = [t1, ...rest].filter((t) => t && t !== tip);
      g.fillStyle = "#2a2a2a";
      font(g, 64, 700);
      let y = textLines(g, wrap(g, t0, W - m * 2, 2), m, 190, 78);
      g.fillStyle = "#2a2a2a";
      g.fillRect(m, y, 90, 4);
      font(g, 38, 500);
      y = textLines(g, body, m, y + 90, 62);
      if (tip) {
        g.fillStyle = "#b5651d";
        textLines(g, [tip], m, y + 20, 62);
      }
      break;
    }
    case "cnsummary": {
      g.fillStyle = main ? "rgba(0,0,0,0.6)" : (opts.bg ?? DEFAULT_BG);
      g.fillRect(0, 0, W, H);
      const save = rest.length ? rest[rest.length - 1] : "";
      const lines = [t1, ...rest.slice(0, -1)].filter(Boolean);
      g.fillStyle = "#fff";
      font(g, 64, 700);
      g.textAlign = "center";
      g.fillText(t0, W / 2, H * 0.3);
      font(g, 38, 500);
      g.textAlign = "left";
      const lx = W * 0.2;
      lines.forEach((l, i) => g.fillText(`·  ${l}`, lx, H * 0.3 + 140 + i * 72));
      if (save) {
        g.fillStyle = "#f2c96b";
        font(g, 34, 600);
        g.textAlign = "center";
        g.fillText(save, W / 2, H - 120);
      }
      break;
    }
    case "cnshop": {
      if (main) {
        g.fillStyle = "rgba(0,0,0,0.45)";
        g.fillRect(0, 0, W, H);
      }
      g.fillStyle = "#fff";
      font(g, 72, 700);
      g.textAlign = "center";
      g.fillText(t0, W / 2, H * 0.48);
      if (t1) {
        font(g, 36, 500);
        g.fillText(t1, W / 2, H * 0.48 + 80);
      }
      break;
    }
  }
  if (opts.sample) {
    g.fillStyle = "rgba(255,255,255,0.7)";
    font(g, 22, 500);
    g.textAlign = "right";
    g.fillText("예시 이미지", W - 40, H - 34);
  }
  return c.toDataURL("image/jpeg", 0.9);
}
