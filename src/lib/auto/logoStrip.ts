import "server-only";
import sharp, { type OverlayOptions } from "sharp";

/**
 * 아래 로고 줄 (2026-12-08 대표 "로고 줄 진행해줘" — 공공기관 행사 포스터 레퍼런스: 바닥에 기관 · 후원 로고).
 * 포스터는 전체 렌더 그대로, 그림 AI 에게는 맨 아래 띠를 비워 두게 하고(logoBandLine) 다 그린 뒤 사장님이 올린 로고 파일을 코드로 붙인다(pasteLogos).
 * 그림 AI 가 로고를 다시 그리면 글자 · 모양이 틀어지므로 로고는 절대 그리게 하지 않는다. 글자 검사는 붙이기 전 그림을 본다 (띠에는 글이 없음).
 */
export const LOGOS_MAX = 4;

/** 띠 높이 = 그림 높이에 대한 비율 (세로 포스터는 얇게, 가로 배너는 두껍게) */
export function logoBandRatio(w: number, h: number): number {
  const r = h / w;
  return r >= 1.15 ? 0.075 : r >= 0.85 ? 0.09 : 0.13;
}

/** 비율 이름("3:4") → 띠 비율 */
export function logoBandRatioOf(aspect: string): number {
  const [a, b] = aspect.split(":").map(Number);
  return a > 0 && b > 0 ? logoBandRatio(a, b) : 0.08;
}

/** 그림 AI 에게: 맨 아래 띠를 비워 둔다 (고쳐 그리기 · 합치기면 예전 그림의 로고 줄도 비움) */
export function logoBandLine(aspect: string, editing: boolean): string {
  const pct = Math.round(logoBandRatioOf(aspect) * 100);
  return [
    `Keep the bottom ${pct}% of the canvas as one plain, calm, empty band in a single flat color taken from the design (no text, no objects, no decorations, no patterns, no gradients there); every text and the main artwork stay above that band. Sponsor logos will be placed in that band afterwards, so never draw any logo, emblem or mark yourself.`,
    editing
      ? "If the image already has a row of logos along the bottom, remove them and leave that band plain and empty."
      : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * 그림 AI 가 실제로 비워 둔 띠 높이: 아래에서 위로 가로줄마다 색이 고른지(가로 표준편차) 보고, 고른 줄이 이어진 데까지 (정한 높이의 두 배까지).
 * 2026-12-08 실서버: AI 띠가 조금 더 높아 칠한 띠 위에 옅은 줄이 남음 / AI 가 띠를 비우지 않고 연락처 줄을 맨 아래까지 그리면 칠한 띠가 그 글을 덮음.
 */
export async function plainBottom(
  src: Buffer,
  W: number,
  H: number,
  want: number,
): Promise<number> {
  const look = Math.min(H, want * 2);
  try {
    const sw = 160;
    const sh = Math.max(1, Math.round((look * sw) / W));
    const { data, info } = await sharp(src)
      .extract({ left: 0, top: H - look, width: W, height: look })
      .resize(sw, sh, { fit: "fill" })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const ch = info.channels;
    const rowStd = (y: number) => {
      let sum = 0,
        sq = 0;
      for (let x = 0; x < info.width; x++) {
        const i = (y * info.width + x) * ch;
        const v = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
        sum += v;
        sq += v * v;
      }
      const m = sum / info.width;
      return Math.sqrt(Math.max(0, sq / info.width - m * m));
    };
    let y = info.height - 1;
    while (y > 0 && rowStd(y - 1) < 10) y--;
    return Math.round(((info.height - y) / info.height) * look);
  } catch {
    return 0;
  }
}

/** 로고 한 장: 바탕이 막힌 그림(JPEG 등)이면 거의 흰 바탕을 투명으로. 색은 바꾸지 않는다 (2026-12-08 대표: 흰색으로 바꾸면 색으로 알아보는 기관 로고가 하얀 덩어리가 됨) */
export async function prepLogo(buf: Buffer): Promise<{ buf: Buffer; w: number; h: number } | null> {
  try {
    const img = sharp(buf).rotate().ensureAlpha();
    const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
    const px = info.width * info.height;
    let clear = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] < 250) clear++;
    const opaque = clear < px * 0.02;
    for (let i = 0; i < data.length; i += 4) {
      // 막힌 바탕의 흰 부분은 투명으로 (흰 상자가 띠 위에 뜨지 않게)
      if (opaque) {
        const lo = Math.min(data[i], data[i + 1], data[i + 2]);
        if (lo > 238) data[i + 3] = 0;
        else if (lo > 215) data[i + 3] = Math.round((data[i + 3] * (238 - lo)) / 23);
      }
    }
    // 빈 가장자리를 잘라 로고 크기를 실제 모양에 맞춘다
    const out = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
      .trim({ threshold: 1 })
      .png()
      .toBuffer({ resolveWithObject: true });
    return { buf: out.data, w: out.info.width, h: out.info.height };
  } catch {
    return null;
  }
}

/**
 * 다 그린 그림(JPEG data URL 또는 버퍼)의 맨 아래 띠를 그 띠의 평균 색으로 고르게 칠하고 로고를 가운데 한 줄로 붙인다.
 * 로고는 원래 색 그대로, 흰 둥근 판 하나 위에 나란히 (2026-12-08 대표 "추천 방식으로" — 공공기관 포스터처럼 띠 색과 상관없이 알아보게). 띠가 거의 흰색이면 판 없이.
 */
export async function pasteLogos(image: string, logos: Buffer[]): Promise<string> {
  const m = /^data:image\/[a-z]+;base64,([A-Za-z0-9+/=]+)$/.exec(image);
  if (!m || !logos.length) return image;
  const src = Buffer.from(m[1], "base64");
  const meta = await sharp(src).metadata();
  const W = meta.width ?? 0;
  const H = meta.height ?? 0;
  if (!W || !H) return image;
  const want = Math.round(H * logoBandRatio(W, H));
  const plain = await plainBottom(src, W, H, want);
  // AI 가 띠를 충분히 비웠으면 그 높이 그대로 칠함, 모자라면 정한 높이 (이때는 아래에서 포스터를 줄여 글을 덮지 않음)
  const fits = plain >= want * 0.8;
  const bandH = fits ? Math.min(want * 2, plain + Math.round(H * 0.002)) : want;
  const top = H - bandH;
  const { channels } = await sharp(src).extract({ left: 0, top, width: W, height: bandH }).stats();
  const [r, g, b] = channels.slice(0, 3).map((c) => Math.round(c.mean));
  const base = fits ? src : await shrinkAbove(src, W, H, bandH, { r, g, b });
  const prepped = (await Promise.all(logos.slice(0, LOGOS_MAX).map((l) => prepLogo(l)))).filter(
    (x): x is NonNullable<typeof x> => x !== null && x.w > 0 && x.h > 0,
  );
  if (!prepped.length) return image;
  // 크기 기준 = 띠 높이 (AI 가 띠를 길게 비워도 로고가 너무 커지지 않게 정한 높이의 1.2배까지)
  const unit = Math.min(bandH, Math.round(want * 1.2));
  const plateOn = r * 0.299 + g * 0.587 + b * 0.114 < 225;
  // 판 높이 = 72%, 로고 높이 = 44% · 판 안 좌우 여백 = 로고 높이의 0.8 · 로고 사이 = 그림 폭 5%. 판 전체는 그림 폭 90% 안
  let logoH = Math.round(unit * (plateOn ? 0.44 : 0.48));
  const gap = Math.round(W * 0.05);
  const widthAt = (h: number) =>
    prepped.reduce((n, p) => n + (p.w * h) / p.h, 0) +
    gap * (prepped.length - 1) +
    (plateOn ? h * 1.6 : 0);
  if (widthAt(logoH) > W * 0.9)
    logoH = Math.max(
      8,
      Math.floor(
        (logoH * (W * 0.9 - gap * (prepped.length - 1))) /
          (widthAt(logoH) - gap * (prepped.length - 1)),
      ),
    );
  const sized = await Promise.all(
    prepped.map(async (p) => {
      const w = Math.max(1, Math.round((p.w * logoH) / p.h));
      return { buf: await sharp(p.buf).resize(w, logoH).png().toBuffer(), w, h: logoH };
    }),
  );
  const total = sized.reduce((n, x) => n + x.w, 0) + gap * (sized.length - 1);
  let x = Math.round((W - total) / 2);
  const placed = sized.map((s) => {
    const at = { input: s.buf, left: x, top: top + Math.round((bandH - s.h) / 2) };
    x += s.w + gap;
    return at;
  });
  const plate: OverlayOptions[] = [];
  if (plateOn) {
    const ph = Math.round(unit * 0.72);
    const pw = Math.min(W, total + Math.round(logoH * 1.6));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${pw}" height="${ph}"><rect width="${pw}" height="${ph}" rx="${ph / 2}" fill="#ffffff"/></svg>`;
    plate.push({
      input: Buffer.from(svg),
      left: Math.round((W - pw) / 2),
      top: top + Math.round((bandH - ph) / 2),
    });
  }
  const band = await sharp({
    create: { width: W, height: bandH, channels: 3, background: { r, g, b } },
  })
    .png()
    .toBuffer();
  const out = await sharp(base)
    .composite([{ input: band, left: 0, top }, ...plate, ...placed])
    .jpeg({ quality: 92 })
    .toBuffer();
  return `data:image/jpeg;base64,${out.toString("base64")}`;
}

/** 띠 자리가 비어 있지 않을 때: 포스터 전체를 같은 비율로 줄여 띠 위에 두고(위는 붙임) 남는 양옆 · 아래를 띠 색으로 — 그림을 납작하게 하거나 글을 덮지 않는다 */
export async function shrinkAbove(
  src: Buffer,
  W: number,
  H: number,
  bandH: number,
  color: { r: number; g: number; b: number },
): Promise<Buffer> {
  const h = H - bandH;
  const w = Math.round((W * h) / H);
  const small = await sharp(src).resize(w, h).png().toBuffer();
  return sharp({ create: { width: W, height: H, channels: 3, background: color } })
    .composite([{ input: small, left: Math.round((W - w) / 2), top: 0 }])
    .png()
    .toBuffer();
}
