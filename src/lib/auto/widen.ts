import "server-only";
import sharp from "sharp";

/**
 * 바탕색으로 이어 늘리기 (P-027, 2026-12-01 팀장 결정 1번 "카카오 3.2:1 · 쇼핑몰 PC 4:1 = 21:9 를 그려 늘림 · 모바일 1.5:1 은 16:9 를 위아래 이어 늘림").
 * 웹배너 틀은 바탕이 한 색 또는 같은 색 그러데이션이라, 그린 그림의 가장자리 색을 줄(가로로 늘릴 때) · 칸(위아래로 늘릴 때)마다 이어 칠한다.
 * 글자는 다시 그리지 않으므로 글자 검사를 다시 하지 않는다. 그림 비용 0원. 반반 틀(사진 칸)은 이음매가 보여 띠 크기에 쓰지 않는다 (webPlaces).
 */
export type WidenTarget = { ratio: number } | { width: number; height: number };

/**
 * 가장자리 띠 폭 (없으면 0): 그림 엔진이 "가장자리 빈 바탕"을 다른 색 띠로 그린 것 (2026-12-01 PC 메인 실제 시험 — 연한 띠를 바깥으로 이어 칠해 경계가 또렷).
 * 가장자리에서 15% 안쪽까지 보며, 같은 거리에서 위아래(또는 양옆) 85% 넘는 줄의 색이 확 바뀌는 곳을 띠 경계로 본다.
 * 일부 줄만 바뀌는 글자 · 물건이나 천천히 바뀌는 그러데이션은 띠가 아님.
 */
function edgeBand(data: Buffer, W: number, H: number, side: "l" | "r" | "t" | "b"): number {
  const horiz = side === "l" || side === "r";
  const len = horiz ? W : H;
  const cross = horiz ? H : W;
  const pos = (d: number, c: number): [number, number] =>
    side === "l" ? [d, c] : side === "r" ? [W - 1 - d, c] : side === "t" ? [c, d] : [c, H - 1 - d];
  const at = (d: number, c: number) => {
    const [x, y] = pos(d, c);
    const i = (y * W + x) * 3;
    return [data[i], data[i + 1], data[i + 2]];
  };
  const N = 40;
  const lines = Array.from({ length: N }, (_, k) => Math.floor(((k + 0.5) * cross) / N));
  for (let d = 4; d <= Math.floor(len * 0.15); d++) {
    let jumps = 0;
    for (const c of lines) {
      const p = at(d, c);
      const q = at(d - 3, c);
      if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) > 45) jumps++;
    }
    if (jumps >= N * 0.85) return Math.min(d + 2, Math.floor(len * 0.15));
  }
  return 0;
}

/** 줄(가로로 늘릴 때) · 칸(위아래)마다 가장자리 8px 평균색, 이웃 줄과 살짝 섞음 (JPEG 잡티로 생기는 줄무늬 줄이기) */
function edgeColors(data: Buffer, W: number, H: number, side: "l" | "r" | "t" | "b"): Float32Array {
  const horiz = side === "l" || side === "r";
  const n = horiz ? H : W;
  const raw = new Float32Array(n * 3);
  const E = 8;
  for (let k = 0; k < n; k++)
    for (let e = 0; e < E; e++) {
      const x = side === "l" ? e : side === "r" ? W - 1 - e : k;
      const y = side === "t" ? e : side === "b" ? H - 1 - e : k;
      const i = (y * W + x) * 3;
      for (let c = 0; c < 3; c++) raw[k * 3 + c] += data[i + c] / E;
    }
  const out = new Float32Array(n * 3);
  const R = 3;
  for (let k = 0; k < n; k++) {
    let cnt = 0;
    for (let j = Math.max(0, k - R); j <= Math.min(n - 1, k + R); j++) {
      cnt++;
      for (let c = 0; c < 3; c++) out[k * 3 + c] += raw[j * 3 + c];
    }
    for (let c = 0; c < 3; c++) out[k * 3 + c] /= cnt;
  }
  return out;
}

export async function widen(buf: Buffer, target: WidenTarget): Promise<Buffer> {
  const ratio = "ratio" in target ? target.ratio : target.width / target.height;
  const full = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const size =
    "ratio" in target
      ? { width: 2048, height: 2048, fit: "inside" as const, withoutEnlargement: true }
      : { width: target.width, height: target.height, fit: "fill" as const };
  // 비율 차이가 5% 아래면 덧칠하지 않고 가운데를 잘라 맞춘다 (배달앱 1280×560 ≈ 21:9 — 아래로 잘린 음식 사진이 가장자리에서 번지지 않게)
  const cur = full.info.width / full.info.height;
  if (Math.abs(ratio / cur - 1) < 0.05) {
    const w = ratio > cur ? full.info.width : Math.round(full.info.height * ratio);
    const h = ratio > cur ? Math.round(full.info.width / ratio) : full.info.height;
    return sharp(buf)
      .removeAlpha()
      .extract({
        left: Math.floor((full.info.width - w) / 2),
        top: Math.floor((full.info.height - h) / 2),
        width: w,
        height: h,
      })
      .resize(size)
      .jpeg({ quality: 88 })
      .toBuffer();
  }
  const horiz = ratio > cur;
  // 늘릴 쪽 가장자리 띠는 잘라 내고 안쪽 바탕색으로 잇는다
  const a = edgeBand(full.data, full.info.width, full.info.height, horiz ? "l" : "t");
  const b = edgeBand(full.data, full.info.width, full.info.height, horiz ? "r" : "b");
  const cut = horiz
    ? { left: a, top: 0, width: full.info.width - a - b, height: full.info.height }
    : { left: 0, top: a, width: full.info.width, height: full.info.height - a - b };
  const { data, info } = await sharp(buf)
    .removeAlpha()
    .extract(cut)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const W = info.width;
  const H = info.height;
  // 이어 칠할 길이 · 이음매 섞기: 5% 넘게 늘릴 때만 원래 그림 가장자리 4% 를 이어 칠한 색으로 부드럽게 섞는다 (안쪽 그러데이션과 만나는 경계 숨기기)
  const W2 = horiz ? Math.round(H * ratio) : W;
  const H2 = horiz ? H : Math.round(W / ratio);
  const pad1 = horiz ? Math.floor((W2 - W) / 2) : Math.floor((H2 - H) / 2);
  const span = horiz ? W : H;
  const feather = (horiz ? W2 - W : H2 - H) / span > 0.05 ? Math.round(span * 0.04) : 0;
  const c1 = edgeColors(data, W, H, horiz ? "l" : "t");
  const c2 = edgeColors(data, W, H, horiz ? "r" : "b");
  const out = Buffer.alloc(W2 * H2 * 3);
  for (let y = 0; y < H2; y++)
    for (let x = 0; x < W2; x++) {
      const o = (y * W2 + x) * 3;
      const along = horiz ? x - pad1 : y - pad1; // 원래 그림 안 거리 (늘리는 축)
      const k = horiz ? y : x; // 가장자리 색 번호
      if (along < 0 || along >= span) {
        const col = along < 0 ? c1 : c2;
        for (let c = 0; c < 3; c++) out[o + c] = col[k * 3 + c];
        continue;
      }
      const sx = horiz ? along : x;
      const sy = horiz ? y : along;
      const i = (sy * W + sx) * 3;
      const d1 = along;
      const d2 = span - 1 - along;
      const t = feather ? Math.max(0, 1 - Math.min(d1, d2) / feather) : 0;
      const col = d1 <= d2 ? c1 : c2;
      for (let c = 0; c < 3; c++)
        out[o + c] = Math.round(data[i + c] * (1 - t) + col[k * 3 + c] * t);
    }
  return sharp(out, { raw: { width: W2, height: H2, channels: 3 } })
    .resize(size)
    .jpeg({ quality: 88 })
    .toBuffer();
}

/** data URL 그림을 늘려 data URL(jpeg)로 */
export async function widenDataUrl(dataUrl: string, target: WidenTarget): Promise<string> {
  const b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const out = await widen(Buffer.from(b64, "base64"), target);
  return `data:image/jpeg;base64,${out.toString("base64")}`;
}
