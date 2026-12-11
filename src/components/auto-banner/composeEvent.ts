import type { BannerSize, Layer, TextLayer } from "../banner-editor/templates";
import {
  badge,
  deepen,
  diagonalBand,
  gradientTitle,
  phoneBand,
  pillChecklist,
  type PartColors,
} from "../banner-editor/parts";
import type { Content } from "./copy";
import type { StylePreset } from "./presets";
import { bgLayer, fitFont, photoLayer, shortWon, textHeight } from "./compose";

/**
 * 프리미엄 이벤트 (2026-10-26, 사용자가 보낸 장당 4~10만원 X배너들의 "원리"만, flyer-references.md 프리미엄 X배너):
 * 짙은 바탕 + 기울인 띠 머리글 + 둘째 줄이 더 큰 그라데이션·흰 테두리 제목 + 주인공 누끼를 글과 겹치기
 * + 흰 알약 체크 목록(장점) + 원형 혜택 배지(숫자가 있을 때만) + 큰 가격 줄 + 아래 큰 전화 띠.
 * 레퍼런스의 문구·숫자·배치를 옮기지 않고, 글·숫자는 언제나 사장님 정보(Content)로 채운다.
 * 장치는 banner-editor/parts.ts. 좌표는 실제 픽셀, u = 짧은 변 1080 기준 배율.
 */

type Out = { background: string; layers: Layer[] };
type Box = { x: number; y: number; w: number; h: number };
const r = Math.round;

/** parts 가 붙인 아이디·묶음(시각이 들어감)을 다시 그려도 같은 이름이 되게 바꾼다 (검수 고침이 다시 맞게) */
function stableIds(layers: Layer[]): Layer[] {
  const groups = new Map<string, string>();
  return layers.map((l, i) => {
    const g = l.group
      ? (groups.get(l.group) ?? groups.set(l.group, `ev-g${groups.size}`).get(l.group)!)
      : undefined;
    return {
      ...l,
      id: l.id.startsWith("ev-") || l.id === "photo" || l.id === "bg" ? l.id : `ev-${i}`,
      ...(g ? { group: g } : {}),
    } as Layer;
  });
}

export function composeEvent(
  style: StylePreset,
  c: Content,
  size: BannerSize,
  image: string | null,
  accentOverride: string | null,
  cutout: string | null,
): Out {
  const sc = { ...style.scheme!, ...(accentOverride ? { accent: accentOverride } : {}) };
  const W = size.width;
  const H = size.height;
  const u = Math.min(W, H) / 1080;
  const land = W / H > 1.6;
  const tall = H / W >= 2;
  const square = H / W < 1.2;
  const L: Layer[] = [bgLayer(W, H, { from: sc.bg, to: deepen(sc.bg, 0.55), dir: "vertical" })];
  const col: PartColors = { main: sc.accent, onMain: sc.onAccent, ink: sc.ink, accent: sc.accent };
  const pill: PartColors = {
    main: "#ffffff",
    onMain: deepen(sc.bg, 0.9),
    ink: sc.ink,
    accent: sc.accent,
  };
  const push = (ls: Layer[]) => L.push(...ls);
  const text = (
    id: string,
    t: string,
    x: number,
    y: number,
    w: number,
    fs: number,
    fill: string,
    extra: Partial<TextLayer> = {},
  ): TextLayer => ({
    id,
    kind: "text",
    text: t,
    x: r(x),
    y: r(y),
    width: r(w),
    fontSize: r(fs),
    fontWeight: "600",
    font: style.bodyFont,
    fill,
    align: "center",
    lineHeight: 1.3,
    ...extra,
  });

  // 가는 빛줄기 두 개 (바탕이 밋밋하지 않게, 잠금)
  L.push({
    id: "ev-ray-0",
    kind: "rect",
    x: r(-W * 0.2),
    y: r(H * 0.18),
    width: r(W * 1.4),
    height: r(6 * u),
    fill: { from: "rgba(255,255,255,0)", to: sc.accent, dir: "horizontal" },
    rotation: -12,
    opacity: 0.35,
    locked: true,
  });
  L.push({
    id: "ev-ray-1",
    kind: "rect",
    x: r(-W * 0.2),
    y: r(H * 0.2),
    width: r(W * 1.4),
    height: r(2 * u),
    fill: { from: sc.accent, to: "rgba(255,255,255,0)", dir: "horizontal" },
    rotation: -12,
    opacity: 0.35,
    locked: true,
  });

  const title = c.title.split("\n").filter(Boolean).join("\n") || c.title;
  const menus = (c.menus ?? []).filter((m) => m.name.trim() && /\d/.test(m.price)).slice(0, 4);
  const points = (c.points ?? []).filter((t) => t.trim()).slice(0, 4);
  // 동그란 혜택 배지는 쓰지 않는다 (2026-11-12 사용자 지시 "동그란거 저런거 넣지마") → 혜택은 늘 띠로
  const num = null as { big: string; small: string } | null;

  /** 사진: 누끼면 그대로 겹쳐 놓고(뒤에 판 없음), 아니면 둥근 모서리 + 강조색 테두리 */
  const photo = (b: Box) => {
    if (b.h <= 40 * u || (!image && !cutout)) return;
    if (cutout) {
      const CUT = 9 / 16;
      const ch = Math.min(b.h, b.w / CUT);
      const cw = ch * CUT;
      L.push({
        id: "photo",
        kind: "image",
        src: cutout,
        x: r(b.x + (b.w - cw) / 2),
        y: r(b.y + b.h - ch),
        width: r(cw),
        height: r(ch),
      });
      return;
    }
    L.push(
      photoLayer(image, b.x, b.y, b.w, b.h, {
        cornerRadius: r(28 * u),
        stroke: sc.accent,
        strokeWidth: r(6 * u),
      }),
    );
  };

  /** 큰 가격 줄: 이름(왼쪽) · 가격(오른쪽, 강조색 굵게), 줄 사이 가는 선 */
  const priceList = (x: number, y: number, w: number, k = 1): number => {
    if (!menus.length) return 0;
    const fsN = 40 * u * k;
    const fsP = 70 * u * k;
    const rowH = fsP * 1.45;
    menus.forEach((m, i) => {
      const yy = y + i * rowH;
      const price = shortWon(m.price);
      L.push(
        text(
          `ev-menu-${i}-n`,
          m.name,
          x,
          yy + (rowH - fsN * 1.3) / 2,
          w * 0.5,
          Math.min(fsN, fitFont(m.name, w * 0.48, fsN)),
          sc.ink,
          { align: "left", fontWeight: "700" },
        ),
      );
      L.push(
        text(
          `ev-menu-${i}-p`,
          price,
          x + w * 0.42,
          yy + (rowH - fsP * 1.15) / 2,
          w * 0.58,
          Math.min(fsP, fitFont(price, w * 0.56, fsP)),
          sc.accent,
          { align: "right", font: "heavy", fontWeight: "400", lineHeight: 1.15 },
        ),
      );
      if (i < menus.length - 1)
        L.push({
          id: `ev-menu-${i}-line`,
          kind: "rect",
          x: r(x),
          y: r(yy + rowH),
          width: r(w),
          height: Math.max(1, r(2 * u)),
          fill: "rgba(255,255,255,0.18)",
        });
    });
    return menus.length * rowH;
  };

  /** 혜택: 숫자가 있으면 원형 배지, 없으면 강조색 알약 띠 */
  const offerBand = (x: number, y: number, w: number, k = 1): number => {
    if (!c.offer || num) return 0;
    const fs = 46 * u * k;
    const h = fs * 2.1;
    L.push({
      id: "ev-offer-bg",
      kind: "rect",
      x: r(x),
      y: r(y),
      width: r(w),
      height: r(h),
      fill: { from: sc.accent, to: deepen(sc.accent), dir: "horizontal" },
      cornerRadius: r(h / 2),
    });
    L.push(
      text(
        "ev-offer",
        c.offer,
        x,
        y + (h - fs * 1.3) / 2,
        w,
        Math.min(fs, fitFont(c.offer, w * 0.88, fs)),
        sc.onAccent,
        { fontWeight: "800" },
      ),
    );
    return h;
  };

  const pad = Math.min(W, H) * 0.07;
  const bandH = Math.min(H * 0.16, 330 * u);
  const bottom = H - bandH;
  const phone = () => {
    if (!c.phone && !c.name) return;
    push(
      phoneBand(
        size,
        bottom,
        c.address ?? "",
        c.phone ?? c.name ?? "",
        c.phone ? (c.name ?? "") : "",
        { ...col, accent: deepen(sc.accent) },
        bandH,
      ).layers,
    );
  };

  if (land) {
    // 가로 현수막: 왼쪽 띠·제목 | 가운데 체크·가격 | 오른쪽 사진, 아래 전화 띠
    const lw = W * 0.34;
    let y = H * 0.08;
    const band = diagonalBand(size, { x: pad, y, w: lw - pad }, c.label || c.name || "EVENT", col);
    push(band.layers);
    y += band.height + 24 * u;
    push(gradientTitle(size, { x: pad, y, w: lw - pad }, title, col).layers);
    const mx = W * 0.38;
    const mw = W * 0.3;
    let my = H * 0.08;
    if (points.length) {
      const p = pillChecklist(size, { x: mx, y: my, w: mw }, points.slice(0, 3), pill);
      push(p.layers);
      my += p.height + 30 * u;
    }
    my += priceList(mx, my, mw, 0.8);
    const px = mx + mw + W * 0.03;
    photo({ x: px, y: H * 0.05, w: W - pad - px, h: bottom - H * 0.07 });
    if (num)
      push(
        badge(size, { x: W - pad - 260 * u, y: H * 0.06, w: 260 * u }, num.big, num.small, col)
          .layers,
      );
    else offerBand(mx, Math.min(my + 20 * u, bottom - 130 * u), mw);
    phone();
    return { background: sc.bg, layers: stableIds(L) };
  }

  const cw = W - pad * 2;
  let y = pad * 0.8;
  const band = diagonalBand(
    size,
    { x: pad + cw * 0.12, y, w: cw * 0.76 },
    c.label || "SPECIAL EVENT",
    col,
  );
  push(band.layers);
  y += band.height + 30 * u;
  // 포스터·정사각은 제목 폭을 줄여 정보 칸 자리를 남긴다
  const tw = tall ? cw : cw * (square ? 0.72 : 0.82);
  const t = gradientTitle(size, { x: pad + (cw - tw) / 2, y, w: tw }, title, col);
  push(t.layers);
  y += t.height + 20 * u;
  if (c.sub && !square) {
    const fs = 38 * u;
    L.push(text("ev-sub", c.sub, pad, y, cw, fs, "rgba(255,255,255,0.8)", { fontWeight: "500" }));
    y += textHeight(c.sub, fs, cw, 1.3) + 30 * u;
  }

  // 아래부터 쌓을 정보 높이를 먼저 재고, 남는 자리를 사진에 준다
  const after = bottom - pad * 0.6;
  const periodH = c.period ? 52 * u : 0;
  const offerH = c.offer && !num ? 46 * u * 2.1 + 26 * u : 0;
  if (tall) {
    const listPts = points.length ? points.length * (120 + 26) * u - 26 * u + 40 * u : 0;
    const menuH = menus.length ? menus.length * 70 * u * 1.45 + 30 * u : 0;
    const photoH = Math.max(0, after - y - listPts - menuH - offerH - periodH);
    photo({ x: pad, y, w: cw, h: Math.min(photoH, cw * 1.25) });
    if (num)
      push(
        badge(
          size,
          { x: W - pad - 300 * u, y: y + Math.min(photoH, cw * 1.25) * 0.05, w: 300 * u },
          num.big,
          num.small,
          col,
        ).layers,
      );
    y += Math.min(photoH, cw * 1.25) + 30 * u;
    if (points.length) {
      const p = pillChecklist(size, { x: pad + cw * 0.04, y, w: cw * 0.92 }, points, pill);
      push(p.layers);
      y += p.height + 40 * u;
    }
    y += priceList(pad + cw * 0.04, y, cw * 0.92);
    if (menus.length) y += 30 * u;
    y += offerBand(pad + cw * 0.08, y, cw * 0.84);
    if (offerH) y += 26 * u;
  } else {
    // 포스터·SNS: 왼쪽 체크·가격·혜택 | 오른쪽 사진(누끼만 글 쪽으로 살짝 겹침) + 배지
    const lw = cw * 0.54;
    const rest = after - y - periodH;
    const pw = cw - lw + (cutout ? cw * 0.06 : -cw * 0.04);
    photo({ x: pad + cw - pw, y, w: pw, h: rest });
    if (num)
      push(badge(size, { x: pad + cw - 250 * u, y, w: 250 * u }, num.big, num.small, col).layers);
    const pts = points.slice(0, square ? 2 : 4);
    // 정보 칸 높이를 재서 자리에 맞게 한 번에 줄인다 (부품 크기도 같이: 배율만큼 작은 판으로 그림)
    const small = (k: number): BannerSize => ({ ...size, width: W * k, height: H * k });
    const gap = 30 * u;
    const need = (k: number) =>
      (pts.length
        ? pillChecklist(small(k), { x: 0, y: 0, w: lw }, pts, pill).height + gap * k
        : 0) +
      menus.length * 70 * u * 0.9 * k * 1.45 +
      (c.offer && !num ? 46 * u * k * 2.1 + gap * k : 0);
    const k = Math.max(0.45, Math.min(1, rest / Math.max(1, need(1))));
    let ly = y;
    if (pts.length) {
      const p = pillChecklist(small(k), { x: pad, y: ly, w: lw }, pts, pill);
      push(p.layers);
      ly += p.height + gap * k;
    }
    ly += priceList(pad, ly, lw, 0.9 * k);
    if (c.offer && !num) offerBand(pad, ly + gap * k * 0.5, lw, k);
    y = after - periodH;
  }
  // 기간: X배너는 가운데 한 줄, 포스터·정사각은 왼쪽 정보 칸 아래 (사진과 겹치지 않게)
  if (c.period)
    L.push(
      text(
        "ev-period",
        c.period,
        pad,
        Math.min(y, after - periodH),
        tall ? cw : cw * 0.54,
        36 * u,
        sc.accent,
        { fontWeight: "700", align: tall ? "center" : "left", letterSpacing: r(36 * u * 0.06) },
      ),
    );
  phone();
  return { background: sc.bg, layers: stableIds(L) };
}
