import {
  DRAFT_FONT,
  DRAFT_SIZES,
  type DraftAspect,
  type DraftInput,
  type DraftPalette,
} from "./fullDraft";

/**
 * 디자이너 기법 시험 (2026-11-17 강사 조언: "현업 디자이너가 쓰는 툴·기능을 파악해 AI 가 그걸 구현하게 하면 퀄리티가 좋아진다").
 * 일러스트레이터·포토샵에서 광고 배너에 흔히 쓰는 기법을 캔버스로 옮긴 것. AI 호출이 없고 글자는 코드가 그려 항상 정확하다.
 *   photoText  글자 안에 사진 채우기 (클리핑 마스크) + 흰 겹 테두리
 *   sticker    오려 낸 그림에 흰 테두리 + 그림자 (오프셋 패스: 스티커처럼)
 *   arcText    휜 글줄 (둘러싸기 왜곡: 글자마다 호를 따라 놓고 돌림)
 *   doodle     손그림 장식 (반짝이 · 곡선 화살표 · 체크)
 *   blob       종이를 오린 듯한 색 판
 * drawCraft 는 전체 렌더 시험과 같은 입력(DraftInput)으로 이 기법들을 써서 한 장을 그린다 (평평한 밑그림과 나란히 비교하려고).
 * 브라우저 캔버스 전용.
 */

type Img = CanvasImageSource & { width: number; height: number };
export type CraftAssets = { hero: Img | null; fill: Img | null };
const HEAD_FONT = `"Black Han Sans", ${DRAFT_FONT}`;

function layer(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext("2d")!];
}

/** 그림을 네모에 꽉 차게 (넘치는 쪽은 가운데 기준으로 잘림) */
function cover(
  ctx: CanvasRenderingContext2D,
  img: Img,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const s = Math.max(w / img.width, h / img.height);
  ctx.drawImage(
    img,
    x + (w - img.width * s) / 2,
    y + (h - img.height * s) / 2,
    img.width * s,
    img.height * s,
  );
}

/** 글자 안에 사진 채우기. 사진이 없으면 두 색 그라데이션. 뒤에 흰 테두리와 부드러운 그림자 */
export function photoText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  fill: Img | null,
  colors: [string, string],
) {
  const font = `400 ${size}px ${HEAD_FONT}`;
  ctx.font = font;
  const w = ctx.measureText(text).width;
  const padX = size * 0.2;
  const [c, l] = layer(w + padX * 2, size * 1.5);
  l.font = font;
  l.textBaseline = "middle";
  l.fillStyle = "#000";
  l.fillText(text, padX, c.height / 2);
  l.globalCompositeOperation = "source-in";
  if (fill) cover(l, fill, 0, 0, c.width, c.height);
  else {
    const g = l.createLinearGradient(0, 0, 0, c.height);
    g.addColorStop(0.2, colors[0]);
    g.addColorStop(0.9, colors[1]);
    l.fillStyle = g;
    l.fillRect(0, 0, c.width, c.height);
  }
  // 사진의 밝고 어두운 곳이 섞이면 글자가 안 읽힌다 → 짙은 색을 살짝 덮어 한 톤으로 모은다
  l.globalCompositeOperation = "source-atop";
  l.globalAlpha = 0.22;
  l.fillStyle = colors[1];
  l.fillRect(0, 0, c.width, c.height);
  l.globalAlpha = 1;
  ctx.save();
  ctx.font = font;
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(0,0,0,0.22)";
  ctx.shadowBlur = size * 0.12;
  ctx.shadowOffsetY = size * 0.05;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = size * 0.16;
  ctx.strokeText(text, x, y);
  // 흰 테두리와 사진 사이에 가는 짙은 선 (글자 모양이 또렷해진다)
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = colors[1];
  ctx.lineWidth = size * 0.035;
  ctx.strokeText(text, x, y);
  ctx.restore();
  ctx.drawImage(c, x - padX, y - c.height / 2);
  return w;
}

/** 휜 글줄: 가운데가 솟은 호를 따라 글자마다 놓고 돌린다. bend = 줄 전체가 도는 각도(라디안), tilt = 줄 전체 기울기 */
export function arcText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  o: { weight: number; color: string; bend: number; tilt: number; outline?: string },
) {
  const chars = Array.from(text);
  ctx.font = `${o.weight} ${size}px ${DRAFT_FONT}`;
  const widths = chars.map((ch) => ctx.measureText(ch).width + size * 0.02);
  const total = widths.reduce((a, b) => a + b, 0);
  const R = total / Math.max(0.01, o.bend);
  const place = (draw: (ch: string) => void) => {
    let s = 0;
    chars.forEach((ch, i) => {
      const a = -o.bend / 2 + (o.bend * (s + widths[i] / 2)) / total;
      ctx.save();
      ctx.translate(total / 2 + R * Math.sin(a), R * (1 - Math.cos(a)));
      ctx.rotate(a);
      draw(ch);
      ctx.restore();
      s += widths[i];
    });
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(o.tilt);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  if (o.outline) {
    ctx.strokeStyle = o.outline;
    ctx.lineWidth = size * 0.18;
    place((ch) => ctx.strokeText(ch, 0, 0));
  }
  ctx.fillStyle = o.color;
  place((ch) => ctx.fillText(ch, 0, 0));
  ctx.restore();
  return total;
}

/** 오려 낸 그림(투명 배경)에 흰 테두리와 그림자를 둘러 스티커처럼. (cx, cy) 가운데, 긴 변 size, rot 기울기 */
export function sticker(
  ctx: CanvasRenderingContext2D,
  img: Img,
  cx: number,
  cy: number,
  size: number,
  rot: number,
  outline: number,
) {
  const s = size / Math.max(img.width, img.height);
  const w = img.width * s;
  const h = img.height * s;
  const m = outline * 2;
  const [white, wl] = layer(w + m * 2, h + m * 2);
  // 흰 실루엣을 둘레로 돌려 찍어 테두리를 만든다
  const [sil, sl] = layer(w, h);
  sl.drawImage(img, 0, 0, w, h);
  sl.globalCompositeOperation = "source-in";
  sl.fillStyle = "#ffffff";
  sl.fillRect(0, 0, w, h);
  for (let k = 0; k < 32; k++)
    wl.drawImage(
      sil,
      m + Math.cos((k / 32) * Math.PI * 2) * outline,
      m + Math.sin((k / 32) * Math.PI * 2) * outline,
    );
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.shadowColor = "rgba(0,0,0,0.28)";
  ctx.shadowBlur = size * 0.06;
  ctx.shadowOffsetY = size * 0.03;
  ctx.drawImage(white, -w / 2 - m, -h / 2 - m);
  ctx.shadowColor = "transparent";
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

/** 손그림 장식 */
export const doodle = {
  /** 네 갈래 반짝이 */
  sparkle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 - Math.PI / 2;
      const b = a + Math.PI / 4;
      if (i === 0) ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.quadraticCurveTo(
        cx + Math.cos(b) * r * 0.12,
        cy + Math.sin(b) * r * 0.12,
        cx + Math.cos(a + Math.PI / 2) * r,
        cy + Math.sin(a + Math.PI / 2) * r,
      );
    }
    ctx.fill();
    ctx.restore();
  },
  /** 한 번 휘는 화살표 (from → to) */
  arrow(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    width: number,
  ) {
    const mx = (x1 + x2) / 2 + (y2 - y1) * 0.35;
    const my = (y1 + y2) / 2 - (x2 - x1) * 0.35;
    const a = Math.atan2(y2 - my, x2 - mx);
    const head = width * 4.5;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.moveTo(x2 - Math.cos(a - 0.5) * head, y2 - Math.sin(a - 0.5) * head);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x2 - Math.cos(a + 0.5) * head, y2 - Math.sin(a + 0.5) * head);
    ctx.stroke();
    ctx.restore();
  },
  /** 손으로 그은 체크 */
  tick(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = size * 0.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + size * 0.32, y + size * 0.34);
    ctx.lineTo(x + size * 0.95, y - size * 0.42);
    ctx.stroke();
    ctx.restore();
  },
};

/** 종이를 오린 듯한 물결 판 (아래에서 올라오는 모양) */
function blob(
  ctx: CanvasRenderingContext2D,
  W: number,
  top: number,
  bottom: number,
  color: string,
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, top + (bottom - top) * 0.35);
  ctx.bezierCurveTo(
    W * 0.28,
    top - (bottom - top) * 0.12,
    W * 0.5,
    top + (bottom - top) * 0.62,
    W,
    top,
  );
  ctx.lineTo(W, bottom);
  ctx.lineTo(0, bottom);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

const lines = (t: string, max: number) =>
  t
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, max);

/** 같은 입력을 디자이너 기법으로 그린 한 장. 글자는 모두 코드가 그린다 (내용이 바뀌지 않음) */
export function drawCraft(
  ctx: CanvasRenderingContext2D,
  d: DraftInput,
  aspect: DraftAspect,
  p: DraftPalette,
  assets: CraftAssets,
) {
  const { width: W, height: H } = DRAFT_SIZES[aspect];
  const pad = Math.round(W * 0.075);
  const bandH = Math.round(H * 0.15);
  const by = H - bandH;
  const measure = (t: string, font: string) => ((ctx.font = font), ctx.measureText(t).width);

  // 바탕 + 종이 오린 판 두 겹
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.16;
  blob(ctx, W, H * 0.42, by, p.accent);
  ctx.globalAlpha = 0.5;
  blob(ctx, W, H * 0.58, by, "#ffffff");
  ctx.globalAlpha = 1;

  let y = pad * 1.1;

  // 머리글: 살짝 기운 알약 이름표
  const label = d.label.trim();
  if (label) {
    const size = Math.round(W * 0.036);
    const w = measure(label, `700 ${size}px ${DRAFT_FONT}`) + size * 1.8;
    const h = size * 2.1;
    ctx.save();
    ctx.translate(pad + w / 2, y + h / 2);
    ctx.rotate(-0.07);
    ctx.shadowColor = "rgba(0,0,0,0.18)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, h / 2);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.fillStyle = "#ffffff";
    ctx.font = `700 ${size}px ${DRAFT_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 0, 0);
    ctx.restore();
    y += h + W * 0.05;
  }

  // 큰 제목: 윗줄은 휜 글줄, 아랫줄(또는 한 줄뿐이면 그 줄)은 사진을 채운 큰 글자
  const head = lines(d.headline, 2);
  const big = head[head.length - 1] ?? "";
  const top = head.length > 1 ? head[0] : "";
  if (top) {
    let size = Math.round(W * 0.1);
    while (size > W * 0.05 && measure(top, `800 ${size}px ${DRAFT_FONT}`) > W - pad * 2) size -= 2;
    arcText(ctx, top, pad, y + size * 0.55, size, {
      weight: 800,
      color: p.ink,
      bend: 0.22,
      tilt: -0.05,
      outline: "#ffffff",
    });
    y += size * 1.12;
  }
  let bs = Math.round(W * 0.19);
  while (bs > W * 0.08 && measure(big, `400 ${bs}px ${HEAD_FONT}`) > W - pad * 2) bs -= 2;
  const bigW = photoText(ctx, big, pad, y + bs * 0.58, bs, assets.fill, [p.accent, p.ink]);
  doodle.sparkle(
    ctx,
    Math.min(W - pad, pad + bigW + bs * 0.22),
    y + bs * 0.08,
    bs * 0.16,
    p.accent,
  );
  doodle.sparkle(
    ctx,
    Math.min(W - pad * 0.7, pad + bigW + bs * 0.44),
    y + bs * 0.34,
    bs * 0.08,
    p.accent,
  );
  y += bs * 1.2;

  // 주인공: 오른쪽에 흰 테두리 스티커 (아래 띠 위에 걸치지 않게)
  const heroSize = Math.min(W * 0.56, (by - y) * 1.25);
  const heroCx = W - pad * 0.5 - heroSize / 2;
  const heroCy = by - heroSize * 0.5 - W * 0.012;
  if (assets.hero && heroSize > W * 0.2)
    sticker(ctx, assets.hero, heroCx, heroCy, heroSize, 0.08, W * 0.012);

  // 특징: 손그림 체크 + 글 (왼쪽 단)
  const ps = Math.round(W * 0.042);
  const colW = W * 0.4;
  let py = y + ps * 0.6;
  let lastW = 0;
  for (const t of lines(d.points, 2)) {
    let size = ps;
    while (size > W * 0.028 && measure(t, `600 ${size}px ${DRAFT_FONT}`) > colW - ps * 1.5)
      size -= 1;
    doodle.tick(ctx, pad, py, ps * 0.9, p.accent);
    ctx.font = `600 ${size}px ${DRAFT_FONT}`;
    ctx.fillStyle = p.sub;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(t, pad + ps * 1.5, py);
    lastW = ctx.measureText(t).width;
    py += ps * 1.8;
  }
  // 특징에서 주인공으로 가는 곡선 화살표
  if (assets.hero && lastW && heroSize > W * 0.2)
    doodle.arrow(
      ctx,
      pad + ps * 1.5 + lastW * 0.5,
      py + ps * 0.2,
      heroCx - heroSize * 0.42,
      heroCy + heroSize * 0.2,
      p.ink,
      W * 0.006,
    );

  // 아래 띠: 가게 이름 · 정가(가운데 줄) · 가격
  ctx.fillStyle = p.band;
  ctx.fillRect(0, by, W, bandH);
  const price = d.price.trim();
  const was = d.was.trim();
  const shop = d.shop.trim();
  let prs = Math.round(W * 0.1);
  const ws = Math.round(W * 0.042);
  const ss = Math.round(W * 0.036);
  const need = () =>
    measure(price, `400 ${prs}px ${HEAD_FONT}`) +
    (was ? measure(was, `500 ${ws}px ${DRAFT_FONT}`) + ws : 0) +
    measure(shop, `600 ${ss}px ${DRAFT_FONT}`) +
    pad;
  while (prs > W * 0.05 && need() > W - pad * 2) prs -= 2;
  const cy = by + bandH / 2;
  ctx.textBaseline = "middle";
  ctx.fillStyle = p.onBand;
  ctx.textAlign = "right";
  ctx.font = `400 ${prs}px ${HEAD_FONT}`;
  ctx.fillText(price, W - pad, cy);
  const pw = ctx.measureText(price).width;
  if (was) {
    ctx.font = `500 ${ws}px ${DRAFT_FONT}`;
    ctx.globalAlpha = 0.75;
    ctx.fillText(was, W - pad - pw - ws, cy + prs * 0.1);
    const ww = ctx.measureText(was).width;
    ctx.fillRect(W - pad - pw - ws - ww, cy + prs * 0.1 - ws * 0.04, ww, Math.max(2, ws * 0.07));
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = "left";
  ctx.font = `600 ${ss}px ${DRAFT_FONT}`;
  ctx.fillText(shop, pad, cy);
}
