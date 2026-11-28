/**
 * 원본 크기로 나누기 시험 (2026-11-19 사용자 "포토샵 느낌으로 옮기고 고치되 화질이 깨지면 안 된다") — 계산만.
 * 그림을 읽는 쪽(Claude)이 고른 "옮길 것" 목록을 너그럽게 받아 정리하고, 0~1000 네모를 원본 픽셀 네모로 바꾼다.
 */
import { isPieceStyle, type PieceStyle } from "@/components/banner-editor/pieceText";

export const MAX_TARGETS = 6;
/** 0~1000 기준으로 이보다 작은 네모는 버린다 (점·찌꺼기) */
const MIN_SIDE = 15;

export type SplitKind = "object" | "text";
/** text · style = 글 조각의 글 내용과 글씨 모양 (P-025 ③: 수정 화면에서 그 조각을 고칠 수 있는 글자 층으로 바꿀 때) */
export type SplitTarget = { label: string; kind: SplitKind; prompt: string; box: [number, number, number, number]; text?: string; style?: PieceStyle };

export function parseTargets(raw: unknown): SplitTarget[] {
  const list = (raw as { targets?: unknown })?.targets;
  if (!Array.isArray(list)) return [];
  const out: SplitTarget[] = [];
  for (const t of list) {
    const o = t as { label?: unknown; kind?: unknown; prompt?: unknown; box?: unknown; text?: unknown; style?: unknown };
    const label = typeof o.label === "string" ? o.label.trim().slice(0, 20) : "";
    const prompt = typeof o.prompt === "string" ? o.prompt.trim().slice(0, 60).trim() : "";
    if (!label || !prompt || (o.kind !== "object" && o.kind !== "text")) continue;
    if (!Array.isArray(o.box) || o.box.length !== 4 || !o.box.every((n) => typeof n === "number" && Number.isFinite(n))) continue;
    const [a, b, c, d] = (o.box as number[]).map((n) => Math.min(1000, Math.max(0, n)));
    const box: SplitTarget["box"] = [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)];
    if (box[2] - box[0] < MIN_SIDE || box[3] - box[1] < MIN_SIDE) continue;
    // 글 조각만 글 내용 (줄은 \n, 한 조각 120자까지) · 글씨 모양
    const text = o.kind === "text" && typeof o.text === "string" ? o.text.replace(/\r/g, "").split("\n").map((s) => s.trim()).filter(Boolean).join("\n").slice(0, 120) : "";
    out.push({ label, kind: o.kind, prompt, box, ...(text ? { text } : {}), ...(o.kind === "text" && isPieceStyle(o.style) ? { style: o.style } : {}) });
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

/**
 * 글자 흰 테두리 빼기 (2026-11-19 사용자): 글자 레이어가 글자 주변 바탕까지 같이 오려져 어두운 곳으로 옮기면 흰 테두리가 보였다.
 * 1) 레이어 테두리(바깥과 맞닿은 칸) 색의 중앙값 = 바탕색. 테두리의 60% 이상이 그 색과 비슷할 때만 (사진 바탕이면 그대로)
 * 2) 칸마다 바탕색과의 거리 d 로 남길 정도 k: 바탕과 비슷하면(BG_TOL 안) 0, 주변 5×5 에서 가장 진한 글자 거리의 70% 이상이면 1, 사이는 비례
 *    — 붓글씨처럼 글자 안쪽 색이 조금씩 달라도 비지 않고, 반쯤 섞인 가장자리만 반투명
 * 3) 반투명 칸은 바탕색을 덜어 낸 글자색으로 (c - (1-k)·bg) / k — 어두운 곳에서 흰빛 테두리가 안 남게
 * 4) 글자색이 바탕과 비슷해 85% 넘게 지워질 것 같으면 그대로
 * 5) outside = 레이어 바로 바깥(원본 그림) 색. 테두리 색이 바깥과 다르면 그 색은 바탕이 아니라 글자를 받친 배지·띠라 그대로 둔다
 *    (P-018 C14 2026-11-28 팀장 점검: "2인 기준 한 냄비" 배지 글자 층에 갈색 얼룩 — 배지 바탕을 지우면서 배지와 사진이 섞인 가장자리가
 *    반쯤 남아 갈색으로 보였다. 배지째 옮기는 게 사장님이 기대하는 것)
 * rgba = 잘라낸 레이어 (w×h, 4채널). 새 배열을 돌려준다.
 */
const BG_TOL = 36;

export function knockOutBackground(rgba: Uint8Array, w: number, h: number, outside?: readonly number[] | null): Uint8Array {
  const n = w * h;
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && rgba[(y * w + x) * 4 + 3] > 8;
  const rim: number[][] = [[], [], []];
  let solid = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!on(x, y)) continue;
      solid++;
      if (on(x - 1, y) && on(x + 1, y) && on(x, y - 1) && on(x, y + 1)) continue;
      const i = (y * w + x) * 4;
      rim[0].push(rgba[i]);
      rim[1].push(rgba[i + 1]);
      rim[2].push(rgba[i + 2]);
    }
  if (!solid || rim[0].length < 8) return rgba;
  const median = (a: number[]) => [...a].sort((p, q) => p - q)[a.length >> 1];
  const bg = rim.map(median);
  const dist = (r: number, g: number, b: number) => Math.hypot(r - bg[0], g - bg[1], b - bg[2]);
  let near = 0;
  for (let k = 0; k < rim[0].length; k++) if (dist(rim[0][k], rim[1][k], rim[2][k]) < BG_TOL) near++;
  if (near < rim[0].length * 0.6) return rgba;
  if (outside && dist(outside[0], outside[1], outside[2]) >= BG_TOL) return rgba;

  const d = new Float32Array(n);
  for (let p = 0; p < n; p++) d[p] = rgba[p * 4 + 3] > 8 ? dist(rgba[p * 4], rgba[p * 4 + 1], rgba[p * 4 + 2]) : 0;
  // 주변 5×5 에서 가장 먼(진한) 거리 — 가로·세로로 나눠 계산
  const rowMax = new Float32Array(n), localMax = new Float32Array(n);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let m = 0;
      for (let k = -2; k <= 2; k++) if (x + k >= 0 && x + k < w) m = Math.max(m, d[y * w + x + k]);
      rowMax[y * w + x] = m;
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let m = 0;
      for (let k = -2; k <= 2; k++) if (y + k >= 0 && y + k < h) m = Math.max(m, rowMax[(y + k) * w + x]);
      localMax[y * w + x] = m;
    }

  const out = new Uint8Array(rgba);
  let kept = 0;
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    if (rgba[i + 3] <= 8) continue;
    const full = Math.max(localMax[p] * 0.7, BG_TOL + 1);
    const k = d[p] <= BG_TOL ? 0 : Math.min(1, (d[p] - BG_TOL) / (full - BG_TOL));
    out[i + 3] = Math.round(rgba[i + 3] * k);
    if (k > 0 && k < 1) for (let c = 0; c < 3; c++) out[i + c] = Math.max(0, Math.min(255, Math.round((rgba[i + c] - (1 - k) * bg[c]) / k)));
    if (out[i + 3] > 8) kept++;
  }
  return kept < solid * 0.15 ? rgba : out;
}

/**
 * 지운 배경 되돌려 붙이기 (2026-11-19, 재 보니 지우는 모델이 그림 전체를 다시 만들어 남겨 둔 작은 글자·솔잎·가게 이름까지 미세하게 바뀜):
 * weight(0~255, 지운 자리 = 255, 경계는 부드럽게) 만큼만 지운 그림, 나머지는 원본 픽셀 그대로. orig·erased = RGB 3채널, weight = 1채널.
 */
export function blendPlate(orig: Uint8Array, erased: Uint8Array, weight: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h * 3);
  for (let p = 0; p < w * h; p++) {
    const k = weight[p] / 255;
    for (let c = 0; c < 3; c++) {
      const i = p * 3 + c;
      out[i] = k === 0 ? orig[i] : k === 1 ? erased[i] : Math.round(orig[i] + (erased[i] - orig[i]) * k);
    }
  }
  return out;
}

/**
 * 잔상 줄이기 (2026-11-20 사용자 "오브제가 이동하고 나면 잔상이 남는데 너무 크다"): 글자 덩어리는 글자 모양 대신 글자를 감싸는 네모 칸을 지운다.
 * 글자 모양대로 지우면 그 모양이 유리처럼 볼록한 잔상으로 남았다 (docs/compare/42-plate-ab.jpg). pad = 네모 너비·높이에 대한 바깥 여유 비율.
 */
export function boxMask(mask: Uint8Array, w: number, h: number, pad: number): Uint8Array {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const out = new Uint8Array(w * h);
  if (x1 < 0) return out;
  const px = (x1 - x0 + 1) * pad, py = (y1 - y0 + 1) * pad;
  const ax = Math.max(0, Math.floor(x0 - px)), bx = Math.min(w - 1, Math.ceil(x1 + px)), ay = Math.max(0, Math.floor(y0 - py)), by = Math.min(h - 1, Math.ceil(y1 + py));
  for (let y = ay; y <= by; y++) out.fill(255, y * w + ax, y * w + bx + 1);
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

export type Rect = { x: number; y: number; w: number; h: number };
export type Size = { w: number; h: number };

/**
 * 수정 화면 깨끗한 음식 층 (2026-11-25 사용자 "음식사진이랑 배경을 먼저 놓고 텍스트 작업이 들어가니까 오브젝트 별로 누끼를 따놓고 수정모드에서"):
 * 완성 포스터에서 오린 음식(poster)에는 위에 얹힌 글자 자국이 딸려 온다 → 사진 먼저로 고른 글자 없는 사진에서 오린 같은 음식(clean)을
 * 포스터 음식 자리 가운데에, 사진 비율 그대로 넓이가 같게 놓는다.
 * 포스터는 그 사진을 꽉 채워 쓴 것(가장자리만 잘림)이라 사진 → 포스터 배율은 거의 max(가로 배율, 세로 배율)이어야 한다.
 * 모양이 20% 넘게 다르거나 · 배율이 25% 넘게 벗어나거나 · 가운데가 짧은 변의 15% 넘게 어긋나면 다른 것을 잡은 것 → null (예전처럼 포스터에서 오린 것)
 */
export function fitClean(poster: Rect, posterSize: Size, clean: Rect, cleanSize: Size): Rect | null {
  if (Math.min(poster.w, poster.h, clean.w, clean.h, posterSize.w, posterSize.h, cleanSize.w, cleanSize.h) <= 0) return null;
  const shape = poster.w / poster.h / (clean.w / clean.h);
  if (shape < 0.8 || shape > 1.25) return null;
  const s = Math.sqrt((poster.w * poster.h) / (clean.w * clean.h));
  const cover = Math.max(posterSize.w / cleanSize.w, posterSize.h / cleanSize.h);
  if (s / cover < 0.75 || s / cover > 1.33) return null;
  const ox = (posterSize.w - cleanSize.w * cover) / 2, oy = (posterSize.h - cleanSize.h * cover) / 2;
  const pcx = poster.x + poster.w / 2, pcy = poster.y + poster.h / 2;
  const ccx = (clean.x + clean.w / 2) * cover + ox, ccy = (clean.y + clean.h / 2) * cover + oy;
  if (Math.hypot(ccx - pcx, ccy - pcy) > Math.min(posterSize.w, posterSize.h) * 0.15) return null;
  const w = Math.round(clean.w * s), h = Math.round(clean.h * s);
  return { x: Math.round(pcx - w / 2), y: Math.round(pcy - h / 2), w, h };
}

/**
 * 물건 마스크 안쪽 구멍 채우기 (2026-11-25 실제 사이트 솥밭식당): 오리는 모델이 밥알 사이·뚝배기 속 찌개를 빈칸으로 남겨
 * 물건 층에 구멍이 나고 배경에는 찌개가 남아 유령 그릇이 그려졌다. 그림 가장자리에서 빈칸(8 이하)으로 이어 갈 수 없는 빈칸 = 둘러싸인 구멍 → 255.
 * 물건 네모 한 칸 바깥까지만 본다 (네모 밖은 모두 바깥) — 그림 전체를 보면 2K 그림 한 장에 약 15MB 를 더 써서
 * 서버 메모리 512MB 를 넘겼다 (2026-11-25 실제 사이트 "Memory limit of 512 MiB exceeded").
 */
export function fillHoles(mask: Uint8Array, w: number, h: number): Uint8Array {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const out = mask.slice();
  if (x1 < 0) return out;
  const ax = Math.max(0, x0 - 1), ay = Math.max(0, y0 - 1), bx = Math.min(w - 1, x1 + 1), by = Math.min(h - 1, y1 + 1);
  const rw = bx - ax + 1, rh = by - ay + 1;
  const outside = new Uint8Array(rw * rh);
  const queue = new Int32Array(rw * rh);
  let head = 0, tail = 0;
  const push = (r: number) => {
    if (outside[r] || mask[(ay + Math.floor(r / rw)) * w + ax + (r % rw)] > 8) return;
    outside[r] = 1;
    queue[tail++] = r;
  };
  for (let x = 0; x < rw; x++) {
    push(x);
    push((rh - 1) * rw + x);
  }
  for (let y = 0; y < rh; y++) {
    push(y * rw);
    push(y * rw + rw - 1);
  }
  while (head < tail) {
    const r = queue[head++], x = r % rw;
    if (x > 0) push(r - 1);
    if (x < rw - 1) push(r + 1);
    if (r >= rw) push(r - rw);
    if (r < (rh - 1) * rw) push(r + rw);
  }
  for (let r = 0; r < outside.length; r++) {
    const i = (ay + Math.floor(r / rw)) * w + ax + (r % rw);
    if (!outside[r] && out[i] <= 8) out[i] = 255;
  }
  return out;
}

/**
 * 깨끗한 층(RGBA, lw×lh, 포스터 좌표 ox·oy 에 놓임)과 포스터 같은 자리(RGB, w×h) 색 차이의 가운데 값 (0~255, 셀 것이 없으면 255).
 * 실제 사이트 (2026-11-25): 같은 음식 6~7, 사진에 없는 배지 자리 82. 가운데 값이라 음식 위 일부에 글자가 얹혀 있어도 흔들리지 않는다.
 */
export function medianGap(layer: Uint8Array, lw: number, lh: number, ox: number, oy: number, rgb: Uint8Array, w: number, h: number): number {
  const hist = new Uint32Array(256);
  let n = 0;
  for (let y = 0; y < lh; y++) {
    const Y = oy + y;
    if (Y < 0 || Y >= h) continue;
    for (let x = 0; x < lw; x++) {
      const X = ox + x, i = (y * lw + x) * 4;
      if (X < 0 || X >= w || layer[i + 3] < 200) continue;
      const j = (Y * w + X) * 3;
      hist[Math.round((Math.abs(layer[i] - rgb[j]) + Math.abs(layer[i + 1] - rgb[j + 1]) + Math.abs(layer[i + 2] - rgb[j + 2])) / 3)]++;
      n++;
    }
  }
  if (!n) return 255;
  let seen = 0;
  for (let v = 0; v < 256; v++) if ((seen += hist[v]) * 2 >= n) return v;
  return 255;
}

export type TrimOptions = { /** 가장자리에서 몇 픽셀 안까지 볼지 (254 까지) */ band: number; /** 이 차이 이하는 지움, 두 배까지는 반쯤 */ tol: number };

/**
 * P-004 (A) 떼어낸 물체 가장자리에 원래 배경이 남는 현상 (2026-11-25 실제 사이트 담솥한상 제육볶음: 공깃밥 왼쪽에 검은 탁자 조각, 고기 둘레에 팬 조각).
 * 오리는 모델(SAM)이 가장자리 바깥 배경을 같이 잡는다 → 가장자리 띠(band) 안에서 물건을 지운 배경(plate, 같은 자리)과 색이 거의 같은 픽셀은 투명하게.
 * layer = 물건 층 RGBA (lw×lh, 포스터 좌표 ox·oy), plate = 물건을 지운 배경 RGB (w×h). 가장자리에서 먼 안쪽은 건드리지 않는다. 원본은 그대로 두고 새 배열.
 */
export function trimEdges(layer: Uint8Array, lw: number, lh: number, ox: number, oy: number, plate: Uint8Array, w: number, h: number, { band, tol }: TrimOptions): Uint8Array {
  const out = layer.slice();
  const n = lw * lh;
  const limit = Math.min(254, Math.max(1, Math.round(band)));
  const dist = new Uint8Array(n).fill(255);
  const queue = new Int32Array(n);
  let head = 0, tail = 0;
  const solid = (i: number) => layer[i * 4 + 3] > 0;
  for (let y = 0; y < lh; y++) {
    for (let x = 0; x < lw; x++) {
      const i = y * lw + x;
      if (!solid(i)) continue;
      if (x === 0 || y === 0 || x === lw - 1 || y === lh - 1 || !solid(i - 1) || !solid(i + 1) || !solid(i - lw) || !solid(i + lw)) {
        dist[i] = 1;
        queue[tail++] = i;
      }
    }
  }
  while (head < tail) {
    const i = queue[head++], d = dist[i];
    if (d >= limit) continue;
    const x = i % lw;
    for (const j of [x > 0 ? i - 1 : -1, x < lw - 1 ? i + 1 : -1, i - lw, i + lw]) {
      if (j < 0 || j >= n || !solid(j) || dist[j] <= d + 1) continue;
      dist[j] = d + 1;
      queue[tail++] = j;
    }
  }
  for (let i = 0; i < n; i++) {
    if (dist[i] > limit) continue;
    const X = ox + (i % lw), Y = oy + Math.floor(i / lw);
    if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
    const s = i * 4, p = (Y * w + X) * 3;
    const diff = (Math.abs(layer[s] - plate[p]) + Math.abs(layer[s + 1] - plate[p + 1]) + Math.abs(layer[s + 2] - plate[p + 2])) / 3;
    if (diff <= tol) out[s + 3] = 0;
    else if (diff < 2 * tol) out[s + 3] = Math.round(layer[s + 3] * ((diff - tol) / tol));
  }
  return out;
}

/**
 * P-004 (A) 이어서: 물건 층(RGBA)에서 가장 큰 덩어리와 떨어진 작은 조각(가장 큰 덩어리의 minFrac 보다 작은 것)을 투명하게.
 * 덩어리 = 알파 16 넘는 픽셀이 8방향으로 이어진 것. 원본은 그대로 두고 새 배열.
 */
export function dropSpecks(layer: Uint8Array, w: number, h: number, minFrac: number): Uint8Array {
  const out = layer.slice();
  const n = w * h;
  const label = new Int32Array(n).fill(-1);
  const queue = new Int32Array(n);
  const sizes: number[] = [];
  for (let s = 0; s < n; s++) {
    if (label[s] >= 0 || layer[s * 4 + 3] <= 16) continue;
    const id = sizes.length;
    let head = 0, tail = 0, size = 0;
    label[s] = id;
    queue[tail++] = s;
    while (head < tail) {
      const i = queue[head++], x = i % w, y = (i - x) / w;
      size++;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= w || (dx === 0 && dy === 0)) continue;
          const j = yy * w + xx;
          if (label[j] >= 0 || layer[j * 4 + 3] <= 16) continue;
          label[j] = id;
          queue[tail++] = j;
        }
      }
    }
    sizes.push(size);
  }
  if (sizes.length < 2) return out;
  const keep = Math.max(...sizes) * minFrac;
  for (let i = 0; i < n; i++) if (label[i] >= 0 && sizes[label[i]] < keep) out[i * 4 + 3] = 0;
  return out;
}

/**
 * P-004 (B) 지우개 모델(fal-ai/bria/eraser) 입력. mask_type 기본값은 "manual"(사람이 붓으로 칠한 마스크)인데 우리 마스크는 SAM 이 만든 것 →
 * 문서대로 "automatic" (fal.ai/models/fal-ai/bria/eraser/api). 2026-11-25 실제 사이트: 공깃밥을 옮긴 자리에 유리 같은 그릇 윤곽이 남음.
 */
export function eraserInput(image_url: string, mask_url: string): { image_url: string; mask_url: string; mask_type: "automatic" } {
  return { image_url, mask_url, mask_type: "automatic" };
}

/** 투명 층(RGBA)의 가장자리 색 = 투명한 곳(알파 128 미만)과 맞닿은 불투명 픽셀들의 평균. 없으면 회색 (P-004 인쇄용 고화질에서 투명한 곳을 채울 색) */
export function edgeColor(rgba: Uint8Array, w: number, h: number): { r: number; g: number; b: number } {
  let r = 0, g = 0, b = 0, n = 0;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && rgba[(y * w + x) * 4 + 3] >= 128;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!solid(x, y) || (solid(x - 1, y) && solid(x + 1, y) && solid(x, y - 1) && solid(x, y + 1))) continue;
      const i = (y * w + x) * 4;
      r += rgba[i];
      g += rgba[i + 1];
      b += rgba[i + 2];
      n++;
    }
  }
  return n ? { r: Math.round(r / n), g: Math.round(g / n), b: Math.round(b / n) } : { r: 128, g: 128, b: 128 };
}
