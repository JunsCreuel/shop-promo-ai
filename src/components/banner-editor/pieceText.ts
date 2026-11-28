import type { FontKey } from "./templates";

/**
 * 그림 속 글자 고치기 (P-025 ③, 2026-11-29 팀장 결정 · 안 docs/agents/round1/P-025-edit-merge.md):
 * 수정 화면의 글 조각(나누기로 오린 그림)을 고칠 수 있는 글자 층으로 바꾼다 — 밑 바탕은 나누기 때 이미 지워져 있다.
 * 글 내용은 나누기 때 Claude 가 적은 것(meta.split.texts), 예전 사본은 처음 누를 때 한 번 읽어 저장한다.
 * 글은 그대로 넣고 고치는 것은 사장님 몫 (P-026 포스터에 문장 넣지 않기와 같이 — 우리가 글을 바꾸지 않음).
 */

/** 글 조각의 글씨 모양 (나누기 · 읽기가 고르는 값) */
export const PIECE_STYLES = ["sans", "bold", "serif", "round", "hand", "display"] as const;
export type PieceStyle = (typeof PIECE_STYLES)[number];
export function isPieceStyle(v: unknown): v is PieceStyle {
  return typeof v === "string" && (PIECE_STYLES as readonly string[]).includes(v);
}

/** 글씨 모양 → 가장 가까운 우리 글꼴 */
const FONT_FOR: Record<PieceStyle, FontKey> = { sans: "sans", bold: "heavy", serif: "serif", round: "round", hand: "pen", display: "display" };
export function fontForStyle(style: PieceStyle | undefined): FontKey {
  return style ? FONT_FOR[style] : "sans";
}

/** 글자 층 줄 간격 */
export const PIECE_LINE_HEIGHT = 1.15;

/** 조각 상자 높이 · 줄 수 → 글자 크기 (오린 상자는 글자에 딱 붙어 있어 마지막 줄은 글자 높이만큼) */
export function fontSizeFor(boxH: number, lines: number): number {
  const n = Math.max(1, lines);
  return Math.max(8, Math.round(boxH / ((n - 1) * PIECE_LINE_HEIGHT + 0.95)));
}

/** 한 줄에 들어갈 폭 어림 (한글 한 자 ≈ 글자 크기, 그 밖 ≈ 0.6) — 상자보다 넓으면 넓혀서 글자 층이 저절로 줄을 바꾸지 않게 */
export function textWidthFor(text: string, fontSize: number): number {
  const lines = text.split("\n");
  return Math.ceil(Math.max(...lines.map((ln) => [...ln].reduce((w, ch) => w + (/[ㄱ-힝]/.test(ch) ? 1 : ch === " " ? 0.3 : 0.6), 0))) * fontSize);
}

/**
 * 조각 그림(RGBA)에서 글자색: 거의 불투명한 화소를 색 칸(채널마다 16단계)으로 세어 가장 많은 칸의 평균.
 * 테두리·그림자보다 글자 속 색이 넓어 그 색이 고른다. density = 상자에서 글자가 차지한 비율 (굵기 어림)
 */
export function inkOf(rgba: ArrayLike<number>): { color: string; density: number } {
  const total = Math.floor(rgba.length / 4);
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  let opaque = 0;
  for (let i = 0; i < total; i++) {
    const a = rgba[i * 4 + 3];
    if (a < 200) continue;
    opaque++;
    const r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const cur = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    cur.n++;
    cur.r += r;
    cur.g += g;
    cur.b += b;
    buckets.set(key, cur);
  }
  let best: { n: number; r: number; g: number; b: number } | null = null;
  for (const v of buckets.values()) if (!best || v.n > best.n) best = v;
  const hex = (v: number) => Math.round(v).toString(16).padStart(2, "0");
  const color = best ? `#${hex(best.r / best.n)}${hex(best.g / best.n)}${hex(best.b / best.n)}` : "#191f28";
  return { color, density: total ? opaque / total : 0 };
}

/** 굵기 어림 (글자에 딱 붙은 상자에서 글자 화소 비율) */
export function weightFor(density: number): "400" | "700" | "800" {
  return density >= 0.38 ? "800" : density >= 0.26 ? "700" : "400";
}

const norm = (s: string) => s.replace(/\s+/g, "");

/**
 * 주문 칸 값(가격 · 정가 · 가게 이름)을 바꾼 글에 맞춰 (글자 검사가 예전 값을 찾지 않게).
 * 조각 글의 같은 줄끼리 짝지어: 그 줄이 값과 같으면 바뀐 줄, 값이 줄 안에 있으면 앞뒤 글을 떼고 남은 부분. 못 찾으면 그대로
 */
export function swapField(value: string, changes: { old: string; now: string }[]): string {
  const v = value.trim();
  if (!v) return value;
  for (const c of changes) {
    const oldLines = c.old.split("\n").map((s) => s.trim()).filter(Boolean);
    const nowLines = c.now.split("\n").map((s) => s.trim()).filter(Boolean);
    for (let k = 0; k < oldLines.length; k++) {
      const o = oldLines[k];
      const n = nowLines[k];
      if (n === undefined || o === n) continue;
      if (o === v) return n;
      const at = o.indexOf(v);
      if (at < 0) continue;
      const head = o.slice(0, at);
      const tail = o.slice(at + v.length);
      if (n.startsWith(head) && n.endsWith(tail) && n.length > head.length + tail.length) return n.slice(head.length, n.length - tail.length).trim();
    }
  }
  return value;
}

/**
 * "원래 글씨 모양으로 다시 그리기"에 보낼 글: 그 시안을 그린 글(before)에서 고친 조각의 줄만 바꾼다.
 * 조각 글이 그린 글의 한 줄 · 여러 줄 · 한 줄의 일부 어디에 있든 찾고, 못 찾은 조각은 missed 로 (그림에 없는 글을 새로 넣지 않음).
 * 서버 글 칸 규칙: 한 줄 40자 · 18줄까지
 */
export function replaceTexts(before: string[], changes: { old: string; now: string }[]): { texts: string[]; missed: number } {
  let out = before.map((s) => s);
  let missed = 0;
  for (const c of changes) {
    const oldLines = c.old.split("\n").map((s) => s.trim()).filter(Boolean);
    const nowLines = c.now.split("\n").map((s) => s.trim()).filter(Boolean);
    if (!oldLines.length || norm(c.old) === norm(c.now)) continue;
    const whole = norm(c.old);
    // 1) 그린 글의 이어진 줄들이 조각 글 전체와 같다 (예: 큰 제목 두 줄)
    let hit = -1;
    let span = 0;
    for (let i = 0; i < out.length && hit < 0; i++) {
      let acc = "";
      for (let j = i; j < out.length; j++) {
        acc += norm(out[j]);
        if (acc === whole) {
          hit = i;
          span = j - i + 1;
          break;
        }
        if (!whole.startsWith(acc)) break;
      }
    }
    if (hit >= 0) {
      out = [...out.slice(0, hit), ...nowLines, ...out.slice(hit + span)];
      continue;
    }
    // 2) 조각 글이 그린 글 한 줄 안에 들어 있다 (예: "점심 특가 7,000원" 줄의 "7,000원")
    const inside = out.findIndex((ln) => norm(ln).includes(whole));
    if (inside >= 0) {
      const ln = out[inside];
      const at = ln.indexOf(c.old.trim());
      out[inside] = at >= 0 ? `${ln.slice(0, at)}${nowLines.join(" ")}${ln.slice(at + c.old.trim().length)}` : nowLines.join(" ");
      continue;
    }
    missed++;
  }
  return { texts: out.map((s) => s.trim()).filter(Boolean).map((s) => s.slice(0, 40)).slice(0, 18), missed };
}
