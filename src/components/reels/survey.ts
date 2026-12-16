import { CENTER_BOX, type Grid, type Look, type Moment, type Source } from "@/lib/reels/source";
import type { Box } from "@/lib/reels/edit";
import { printOf, viewsOf } from "@/lib/reels/views";
import { openMedia, thumbOf } from "./clips";
import { seek } from "./encodeReel";

/** 원본을 눈으로 보기 전에 잴 수 있는 것: 밝기 · 복잡한 자리 · 화면이 바뀌는 때 · 소리가 튀는 때 */
const COLS = 12;
const ROWS = 20;
const CELL = 8;
const round2 = (n: number) => Math.round(n * 100) / 100;

function pixels(el: CanvasImageSource, w: number, h: number): Uint8ClampedArray {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("canvas");
  g.drawImage(el, 0, 0, w, h);
  return g.getImageData(0, 0, w, h).data;
}
const lumaOf = (d: Uint8ClampedArray, i: number) => d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;

export function gridOf(el: CanvasImageSource): Grid {
  const [w, h] = [COLS * CELL, ROWS * CELL];
  const d = pixels(el, w, h);
  const grid: Grid = { cols: COLS, rows: ROWS, luma: [], busy: [] };
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      let sum = 0;
      let edge = 0;
      for (let y = 0; y < CELL; y++)
        for (let x = 0; x < CELL; x++) {
          const i = (r * CELL + y) * w + c * CELL + x;
          const v = lumaOf(d, i);
          sum += v;
          if (x < CELL - 1) edge += Math.abs(v - lumaOf(d, i + 1));
          if (y < CELL - 1) edge += Math.abs(v - lumaOf(d, i + w));
        }
      grid.luma.push(Math.round(sum / (CELL * CELL)));
      grid.busy.push(round2(edge / (2 * CELL * (CELL - 1)) / 255));
    }
  return grid;
}

/** 가장자리 색을 한 톤 눌러 바탕으로 쓴다 */
export function toneOf(el: CanvasImageSource): string {
  const n = 24;
  const d = pixels(el, n, n);
  const sum = [0, 0, 0];
  let count = 0;
  for (let i = 0; i < n * n; i++) {
    const [x, y] = [i % n, Math.floor(i / n)];
    if (x > 1 && x < n - 2 && y > 1) continue;
    for (let k = 0; k < 3; k++) sum[k] += d[i * 4 + k];
    count++;
  }
  const mean = sum.map((v) => v / count);
  const dark = mean[0] * 0.299 + mean[1] * 0.587 + mean[2] * 0.114 < 150;
  return `#${mean.map((v) => Math.round(dark ? v * 0.45 : v + (255 - v) * 0.6).toString(16).padStart(2, "0")).join("")}`;
}

/** 세밀한 부분이 몰린 자리를 대상으로 짐작한다 (담당자가 고칠 수 있다) */
function guessSubject(g: Grid): Box {
  const side = (n: number, at: (i: number, k: number) => number, other: number): [number, number] => {
    const sums = Array.from({ length: n }, (_, i) => Array.from({ length: other }, (_, k) => at(i, k)).reduce((a, b) => a + b, 0));
    const total = sums.reduce((a, b) => a + b, 0);
    if (!total) return [0.15, 0.85];
    let run = 0;
    let [lo, hi] = [0, 1];
    sums.forEach((v, i) => {
      if (run < total * 0.08) lo = i / n;
      if (run < total * 0.92) hi = (i + 1) / n;
      run += v;
    });
    return [lo, hi];
  };
  const [x0, x1] = side(g.cols, (c, r) => g.busy[r * g.cols + c], g.rows);
  const [y0, y1] = side(g.rows, (r, c) => g.busy[r * g.cols + c], g.cols);
  return x1 - x0 < 0.2 || y1 - y0 < 0.2 ? CENTER_BOX : { x0, y0, x1, y1 };
}
const middle = (b: Box): Box => ({ x0: b.x0 + (b.x1 - b.x0) * 0.25, x1: b.x1 - (b.x1 - b.x0) * 0.25, y0: b.y0 + (b.y1 - b.y0) * 0.3, y1: b.y1 - (b.y1 - b.y0) * 0.3 });

/** 촘촘함(옆 점과의 차이)과 고른 정도 */
function detailOf(d: Uint8ClampedArray, w: number, h: number): { detail: number; light: number; spread: number } {
  let [edge, sum, square] = [0, 0, 0];
  for (let i = 0; i < w * h; i++) {
    const v = lumaOf(d, i);
    sum += v;
    square += v * v;
    if (i % w < w - 1) edge += Math.abs(v - lumaOf(d, i + 1));
  }
  const mean = sum / (w * h);
  return { detail: edge / (w * h), light: mean / 255, spread: Math.sqrt(Math.max(0, square / (w * h) - mean * mean)) };
}
const [SW, SH] = [36, 64];
/** 두 화면의 차이 (평균 밝기 차) */
function gapOf(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let by = 0;
  for (let i = 0; i < SW * SH; i++) by += Math.abs(lumaOf(a, i) - lumaOf(b, i));
  return by / (SW * SH);
}
const CUT = 34;
/** lo 와 hi 사이에서 화면이 한 번에 바뀐 프레임을 좁혀 찾는다 */
async function exactCut(el: HTMLVideoElement, lo: number, hi: number, first: Uint8ClampedArray): Promise<number> {
  while (hi - lo > 1 / 60) {
    const mid = (lo + hi) / 2;
    await seek(el, mid);
    if (gapOf(pixels(el, SW, SH), first) > CUT * 0.6) hi = mid;
    else lo = mid;
  }
  return round2(hi);
}

export type Motion = { cuts: number[]; changes: number[]; turns: number[]; still: boolean; blank: [number, number][]; /** 알아볼 수 있는 첫 화면 */ clear: number };
/** 화면이 바뀌는 때. 한순간에 크게 바뀌면 컷, 그보다 작으면 움직임 */
export async function motionOf(el: HTMLVideoElement, length: number): Promise<Motion> {
  const step = Math.max(0.15, length / 160);
  const diffs: { at: number; by: number }[] = [];
  const looks: { at: number; detail: number; spread: number }[] = [];
  let before: Uint8ClampedArray | null = null;
  for (let t = 0; t < length - 0.05; t += step) {
    await seek(el, t);
    const now = pixels(el, SW, SH);
    looks.push({ at: round2(t), ...detailOf(now, SW, SH) });
    if (before) {
      const by = gapOf(now, before);
      diffs.push({ at: by > CUT ? await exactCut(el, t - step, t, before) : round2(t), by });
    }
    before = now;
  }
  const cuts = diffs.filter((d) => d.by > CUT).map((d) => d.at);
  const usual = [...diffs].sort((a, b) => a.by - b.by)[Math.floor(diffs.length / 2)]?.by ?? 0;
  const peaks = diffs.filter((d, i) => d.by <= CUT && d.by > Math.max(3, usual * 2) && d.by >= (diffs[i - 1]?.by ?? 0) && d.by > (diffs[i + 1]?.by ?? 0));
  // 긴 영상은 떨어져 있는 여러 순간을 남긴다 (가까운 것 가운데는 가장 큰 것)
  const most = Math.min(8, 3 + Math.floor(length / 8));
  const apart = (all: typeof diffs) => {
    const picked: typeof diffs = [];
    for (const d of [...all].sort((a, b) => b.by - a.by)) if (picked.length < most && picked.every((p) => Math.abs(p.at - d.at) >= 1.2)) picked.push(d);
    return picked.map((d) => d.at).sort((a, b) => a - b);
  };
  const changes = apart(peaks);
  // 이미 이어 붙인 원본은 화면이 확 바뀌는 곳도 장면이 나뉘는 자리
  const turns = apart([...diffs.filter((d) => d.by > CUT), ...peaks]);
  const blank: [number, number][] = [];
  looks.forEach((l, i) => {
    if (l.spread > 4) return;
    const last = blank[blank.length - 1];
    if (last && looks[i - 1]?.spread <= 4) last[1] = round2(Math.min(length, l.at + step));
    else blank.push([l.at, round2(Math.min(length, l.at + step))]);
  });
  const top = looks.reduce((n, l) => Math.max(n, l.detail), 0);
  const clear = looks.find((l) => l.spread > 4 && l.detail > top * 0.35)?.at ?? 0;
  return { cuts, changes, turns, still: diffs.every((d) => d.by < 1.5), blank: blank.filter(([a, b]) => b - a >= 0.3), clear };
}

const [LW, LH] = [72, 128];
/** 줄마다 · 칸마다 평균을 낸 윤곽. 화면이 통째로 얼마나 밀렸는지 재는 데 쓴다 */
function profiles(d: Uint8ClampedArray): [number[], number[]] {
  const [cols, rows] = [new Array<number>(LW).fill(0), new Array<number>(LH).fill(0)];
  for (let i = 0; i < LW * LH; i++) {
    const v = lumaOf(d, i);
    cols[i % LW] += v / LH;
    rows[Math.floor(i / LW)] += v / LW;
  }
  return [cols, rows];
}
function shift(a: readonly number[], b: readonly number[]): number {
  let [best, at] = [Infinity, 0];
  for (let by = -5; by <= 5; by++) {
    let sum = 0;
    for (let i = 5; i < a.length - 5; i++) sum += Math.abs(a[i] - b[i + by]);
    if (sum < best) [best, at] = [sum, by];
  }
  return at;
}
/** 한 장면의 선명함 · 밝기 · 흔들림. 흔들림 = 밀리는 방향이 이리저리 바뀌는 정도 (한쪽으로 움직이는 촬영은 세지 않는다) */
async function lookOf(el: HTMLVideoElement, at: number, to: number): Promise<Look> {
  const moves: [number, number][] = [];
  let [detail, light, n] = [0, 0, 0];
  let last: [number[], number[]] | null = null;
  let grid: Grid | null = null;
  for (let t = at + 0.05; t < Math.min(to, at + 0.6); t += 1 / 15) {
    await seek(el, t);
    const d = pixels(el, LW, LH);
    const m = detailOf(d, LW, LH);
    [detail, light, n] = [detail + m.detail, light + m.light, n + 1];
    const now = profiles(d);
    if (last) moves.push([shift(last[0], now[0]), shift(last[1], now[1])]);
    last = now;
    grid ??= gridOf(el);
  }
  const jerk = moves.slice(1).reduce((sum, m, i) => sum + Math.abs(m[0] - moves[i][0]) + Math.abs(m[1] - moves[i][1]), 0) / Math.max(1, moves.length - 1);
  const seen = grid ?? gridOf(el);
  const subject = guessSubject(seen);
  return { at: round2(at), sharp: detail / Math.max(1, n), light: round2(light / Math.max(1, n)), shake: round2(Math.min(1, jerk / 4)), print: printOf(seen), grid: seen, subject, point: middle(subject) };
}

/** 영상 원본의 장면 나뉨 · 단색 구간 · 장면마다 잰 값 · 대표 화면 */
export async function readShots(el: HTMLVideoElement, s: Source): Promise<Pick<Source, "cuts" | "blank" | "looks" | "thumb">> {
  const motion = await motionOf(el, s.length);
  return shotsFrom(el, s, motion);
}
async function shotsFrom(el: HTMLVideoElement, s: Source, motion: Motion): Promise<Pick<Source, "cuts" | "blank" | "looks" | "thumb">> {
  await seek(el, Math.min(motion.clear + 0.05, s.length - 0.05));
  const thumb = thumbOf(el, el.videoWidth, el.videoHeight);
  const next = { cuts: motion.cuts, blank: motion.blank, looks: [], thumb };
  const raw: Look[] = [];
  for (const v of viewsOf({ ...s, ...next })) raw.push(await lookOf(el, v.from, v.to));
  const top = raw.reduce((n, l) => Math.max(n, l.sharp), 0);
  return { ...next, looks: raw.map((l) => ({ ...l, sharp: top ? round2(l.sharp / top) : 0 })) };
}

/** 소리가 갑자기 커지는 때 (포크가 닿는 소리 · 음악의 박자). 소리가 없으면 null */
export async function hitsOf(url: string, most = 400): Promise<number[] | null> {
  const rate = 16_000;
  const mixed = await fetch(url)
    .then((r) => r.arrayBuffer())
    .then((b) => new OfflineAudioContext(1, rate, rate).decodeAudioData(b))
    .catch(() => null);
  if (!mixed) return null;
  const d = mixed.getChannelData(0);
  const size = Math.round(mixed.sampleRate * 0.02);
  const loud: number[] = [];
  for (let at = 0; at + size <= d.length; at += size) {
    let sum = 0;
    for (let i = at; i < at + size; i++) sum += d[i] * d[i];
    loud.push(Math.sqrt(sum / size));
  }
  const top = loud.reduce((a, b) => Math.max(a, b), 0);
  if (top < 0.004) return null;
  const hits: { at: number; by: number }[] = [];
  for (let i = 4; i < loud.length; i++) {
    const past = (loud[i - 1] + loud[i - 2] + loud[i - 3] + loud[i - 4]) / 4;
    const by = loud[i] - past;
    if (by < top * 0.18) continue;
    const at = round2(i * 0.02);
    const last = hits[hits.length - 1];
    if (!last || at - last.at > 0.2) hits.push({ at, by });
    else if (by > last.by) Object.assign(last, { at, by });
  }
  return hits.sort((a, b) => b.by - a.by).slice(0, most).map((h) => h.at).sort((a, b) => a - b);
}

export async function surveySource(url: string, id: string, name: string, video: boolean): Promise<Source> {
  const [media, thumb] = await openMedia(url, video);
  const el = media.el;
  const [width, height] = media.kind === "photo" ? [media.el.naturalWidth, media.el.naturalHeight] : [media.el.videoWidth, media.el.videoHeight];
  const base = { id, name, width, height, thumb, shows: "", ask: "", say: "" };
  if (media.kind === "photo") {
    const grid = gridOf(el);
    const subject = guessSubject(grid);
    return { ...base, kind: "photo", length: 0, role: width > height ? "whole" : "detail", grid, tone: toneOf(el), subject, point: middle(subject), moments: [], still: false, hasSound: false };
  }
  const motion = await motionOf(media.el, media.length);
  const hits = await hitsOf(url, 5);
  await seek(media.el, Math.min(motion.changes[0] ?? media.length / 2, media.length - 0.05));
  const grid = gridOf(el);
  const subject = guessSubject(grid);
  const moments: Moment[] = [...motion.turns.map((at) => ({ at, kind: "change" as const, note: "" })), ...(hits ?? []).map((at) => ({ at, kind: "sound" as const, note: "" }))].sort((a, b) => a.at - b.at);
  const made: Source = { ...base, kind: "video", length: round2(media.length), role: "action", grid, tone: toneOf(el), subject, point: middle(subject), moments, still: motion.still, hasSound: hits !== null };
  return { ...made, ...(await shotsFrom(media.el, made, motion)) };
}

const FRAMES = 8;
/** 볼 시각: 고르게 나눈 자리 + 화면이 바뀐 순간 (바뀐 직후) */
export function frameTimes(s: Pick<Source, "length" | "moments">): number[] {
  const turns = s.moments.filter((m) => m.kind !== "sound").map((m) => round2(Math.min(s.length - 0.05, m.at + 0.3)));
  const even = Math.min(6, Math.max(2, Math.ceil(s.length / 1.2)));
  const out = turns.slice(0, FRAMES - 2);
  for (let i = 0; i < even && out.length < FRAMES; i++) {
    const at = round2(((i + 0.5) * s.length) / even);
    if (out.every((t) => Math.abs(t - at) > s.length / (even * 3))) out.push(at);
  }
  return out.sort((a, b) => a - b);
}

/** 무엇이 보이는지 적을 때 보낼 작은 화면들: 사진 한 장, 동영상은 시각을 적은 여러 장 */
export async function framesOf(url: string, s: Pick<Source, "kind" | "length" | "width" | "height" | "moments">): Promise<{ at: number; jpeg: string }[]> {
  const [media] = await openMedia(url, s.kind === "video");
  const k = Math.min(1, 640 / Math.max(s.width, s.height));
  const c = document.createElement("canvas");
  c.width = Math.round(s.width * k);
  c.height = Math.round(s.height * k);
  const out: { at: number; jpeg: string }[] = [];
  for (const at of s.kind === "photo" ? [0] : frameTimes(s)) {
    if (media.kind === "video") await seek(media.el, at);
    c.getContext("2d")?.drawImage(media.el, 0, 0, c.width, c.height);
    out.push({ at, jpeg: c.toDataURL("image/jpeg", 0.8).split(",")[1] });
  }
  return out;
}
