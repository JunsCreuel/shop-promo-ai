import type { BannerSize, FontKey, Layer, ShapeLayer, TextLayer } from "../banner-editor/templates";
import {
  bgLayer,
  fitFont,
  photoLayer,
  rotatedTopLeft,
  shortWon,
  textWidth,
} from "../auto-banner/compose";
import { measure } from "../auto-banner/draw";
import type { StylePreset } from "../auto-banner/presets";

/**
 * 인스타 카드뉴스 한 장 그리기 (1080×1350 또는 1080×1080).
 * 트렌디 스타일(presets.ts 의 scheme·글꼴)을 그대로 써서 한 세트가 같은 옷을 입는다.
 *   cover   = 머리글 + 초대형 제목 + 부제 + 사진(누끼면 제목 앞으로 겹침)
 *   content = 큰 번호 + 제목 + 설명 + 항목(메뉴는 이름·가격 줄, 나머지는 알약 줄)
 *   cta     = 마무리 제목 + 혜택 스티커 + 전화·주소·기간
 * 모든 글은 편집기에서 고칠 수 있는 레이어. 가격·전화·기간은 사장님 정보 그대로.
 */

export type CardSlide = {
  kind: "cover" | "content" | "cta";
  title: string;
  body: string;
  points: string[];
};
export type CardShop = {
  name: string;
  phone: string;
  address: string;
  benefit: string;
  period: string;
};

export const CARD_SIZES: Record<"portrait" | "square", BannerSize> = {
  portrait: {
    id: "card45",
    group: "online",
    label: "인스타 피드 4:5",
    mm: null,
    dpi: 0,
    width: 1080,
    height: 1350,
  },
  square: {
    id: "card11",
    group: "online",
    label: "인스타 피드 1:1",
    mm: null,
    dpi: 0,
    width: 1080,
    height: 1080,
  },
};

type Align = TextLayer["align"];

/** 실제 글꼴로 잰 여러 줄 글 높이 (화면이 줄을 바꾸는 것과 맞추려고) */
function textHeight(
  t: string,
  fs: number,
  w: number,
  lh: number,
  font: FontKey,
  weight = "500",
): number {
  const lines = t
    .split("\n")
    .reduce((n, ln) => n + Math.max(1, Math.ceil((measure(ln, fs, font, weight) * 1.04) / w)), 0);
  return lines * fs * lh;
}
const SANS: FontKey[] = ["sans", "gothic", "suit", "wanted", "serif"];

export function composeCard(
  style: StylePreset,
  slide: CardSlide,
  index: number,
  total: number,
  shop: CardShop,
  label: string,
  size: BannerSize,
  image: string | null,
  cutout: string | null,
): { background: string; layers: Layer[] } {
  const kind = style.layout ?? "clean";
  const sc = style.scheme ?? {
    bg: "#f6f4ef",
    ink: "#111111",
    sub: "#555555",
    accent: "#d9531e",
    onAccent: "#ffffff",
  };
  const W = size.width;
  const H = size.height;
  const u = W / 1080;
  const r = Math.round;
  const clear = "rgba(0,0,0,0)";
  const dark = kind === "pop" || kind === "sport" || kind === "premium";
  const serif = kind === "retro" || kind === "premium";
  const titleFont = style.titleFont;
  const bodyFont = style.bodyFont;
  const titleWeight: TextLayer["fontWeight"] = kind === "retro" ? "800" : "700";
  const bg =
    kind === "retro"
      ? { from: sc.bg, to: "#e6d3ac", dir: "vertical" as const }
      : kind === "premium"
        ? { from: "#1b1916", to: sc.bg, dir: "vertical" as const }
        : sc.bg;
  const L: Layer[] = [bgLayer(W, H, bg)];
  const text = (
    id: string,
    t: string,
    x: number,
    y: number,
    w: number,
    fs: number,
    fill: string,
    align: Align = "left",
    weight: TextLayer["fontWeight"] = "500",
    font: FontKey = bodyFont,
    extra: Partial<TextLayer> = {},
  ): void => {
    L.push({
      id,
      kind: "text",
      text: t,
      x: r(x),
      y: r(y),
      width: r(w),
      fontSize: r(fs),
      fontWeight: SANS.includes(font) ? weight : "400",
      font,
      fill,
      align,
      lineHeight: 1.25,
      ...extra,
    });
  };
  const rect = (
    id: string,
    x: number,
    y: number,
    w: number,
    h: number,
    extra: Partial<ShapeLayer> = {},
  ) =>
    L.push({
      id,
      kind: "rect",
      x: r(x),
      y: r(y),
      width: r(w),
      height: Math.max(1, r(h)),
      fill: sc.accent,
      ...extra,
    } as Layer);
  const tint = dark
    ? "rgba(255,255,255,0.08)"
    : kind === "retro"
      ? "rgba(43,29,20,0.06)"
      : "#ffffff";
  const line = dark ? "rgba(255,255,255,0.22)" : "rgba(0,0,0,0.14)";

  const pad = 92 * u;
  const cw = W - pad * 2;

  // 레트로: 두 줄 테두리
  if (kind === "retro") {
    const m = 30 * u;
    rect("frame-out", m, m, W - m * 2, H - m * 2, {
      fill: clear,
      stroke: sc.ink,
      strokeWidth: r(6 * u),
      locked: true,
    });
    rect("frame-in", m + 14 * u, m + 14 * u, W - (m + 14 * u) * 2, H - (m + 14 * u) * 2, {
      fill: clear,
      stroke: sc.ink,
      strokeWidth: Math.max(1, r(2 * u)),
      locked: true,
    });
  }

  // 맨 아래: 가게 이름 · 쪽 번호
  const footY = H - pad * 0.62 - 34 * u;
  const footer = () => {
    if (kind === "premium" || kind === "retro")
      rect("foot-line", pad, footY - 26 * u, cw, 1.5 * u, {
        fill: kind === "premium" ? sc.accent : sc.ink,
      });
    if (shop.name)
      text("foot-name", shop.name, pad, footY, cw * 0.7, 30 * u, sc.sub, "left", "700", bodyFont, {
        letterSpacing: r(30 * u * 0.04),
      });
    text(
      "foot-page",
      `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`,
      pad + cw * 0.6,
      footY,
      cw * 0.4,
      30 * u,
      sc.sub,
      "right",
      "500",
      serif ? "serif" : bodyFont,
    );
  };

  /** 줄마다 따로 그리는 큰 제목 (둘째 줄은 강조색). 그린 높이를 돌려준다 */
  const headline = (
    t: string,
    x: number,
    y: number,
    w: number,
    maxFs: number,
    align: Align,
    maxH = Infinity,
  ) => {
    const lines = t
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const lh = serif ? 1.18 : 1.1;
    const fs = Math.min(fitFont(lines.join("\n"), w, maxFs), maxH / (lines.length * lh));
    lines.forEach((ln, i) => {
      const f = Math.min(fs, fitFont(ln, w, maxFs));
      text(
        `title-${i}`,
        ln,
        x,
        y + i * fs * lh,
        w,
        f,
        lines.length > 1 && i === 1 ? sc.accent : sc.ink,
        align,
        titleWeight,
        titleFont,
        { lineHeight: lh },
      );
    });
    return lines.length * fs * lh;
  };

  /** 사진 칸 (스타일마다 틀이 다름). 누끼면 틀 없이 주인공만 */
  const photo = (x: number, y: number, w: number, h: number) => {
    if (cutout) {
      const CUT = 9 / 16;
      const ch = Math.min(h * 1.06, (w * 1.1) / CUT);
      const cwid = ch * CUT;
      L.push({
        id: "cutout",
        kind: "image",
        src: cutout,
        x: r(x + (w - cwid) / 2),
        y: r(y + h - ch),
        width: r(cwid),
        height: r(ch),
      });
      return;
    }
    if (kind === "retro") {
      const b = 14 * u;
      rect("photo-mat", x, y, w, h, { fill: "#fbf6ea", stroke: sc.ink, strokeWidth: r(4 * u) });
      L.push(photoLayer(image, x + b, y + b, w - b * 2, h - b * 2));
    } else if (kind === "premium") {
      const rad = Math.min(w / 2, h / 2);
      rect("arch-line", x + 16 * u, y - 16 * u, w, h, {
        fill: clear,
        stroke: sc.accent,
        strokeWidth: Math.max(1, r(2 * u)),
        cornerRadius: [r(rad), r(rad), 0, 0],
        locked: true,
      });
      L.push(photoLayer(image, x, y, w, h, { cornerRadius: [r(rad), r(rad), 0, 0] }));
    } else if (kind === "pop") {
      L.push(
        photoLayer(image, x, y, w, h, {
          cornerRadius: r(Math.min(w, h) / 2),
          stroke: sc.ink,
          strokeWidth: r(8 * u),
        }),
      );
    } else {
      L.push(photoLayer(image, x, y, w, h, { cornerRadius: r(40 * u) }));
    }
  };

  /** 혜택 스티커: 레트로 = 빨간 도장, 프리미엄 = 금색 테두리 상자, 나머지 = 별 터짐 */
  const offer = (t: string, cx: number, cy: number, d: number) => {
    if (!t) return;
    if (kind === "premium") {
      const fs = Math.min(44 * u, fitFont(t, d * 1.6, 44 * u));
      const pw = textWidth(t, fs) + fs * 2.4;
      const ph = fs * 2.2;
      rect("offer-box", cx - pw / 2, cy - ph / 2, pw, ph, {
        fill: clear,
        stroke: sc.accent,
        strokeWidth: r(2 * u),
      });
      text("offer", t, cx - pw / 2, cy - fs * 0.62, pw, fs, sc.accent, "center", "700", titleFont);
      return;
    }
    const two = t.length > 6 ? t.replace(/^(.{2,8}?)\s/, "$1\n") : t;
    const n = two.split("\n").length;
    const fs = fitFont(two, d * 0.62, d * 0.2);
    if (kind === "retro") {
      L.push({
        id: "stamp",
        kind: "ellipse",
        x: r(cx - d / 2),
        y: r(cy - d / 2),
        width: r(d),
        height: r(d),
        fill: sc.accent,
      });
      const di = d * 0.86;
      L.push({
        id: "stamp-ring",
        kind: "ellipse",
        x: r(cx - di / 2),
        y: r(cy - di / 2),
        width: r(di),
        height: r(di),
        fill: clear,
        stroke: sc.onAccent,
        strokeWidth: Math.max(2, r(d * 0.012)),
      });
    } else {
      const at = rotatedTopLeft(cx, cy, d, d, -8);
      L.push({
        id: "burst",
        kind: "path",
        shape: "burst",
        x: r(at.x),
        y: r(at.y),
        width: r(d),
        height: r(d),
        fill: sc.accent,
        rotation: -8,
      });
    }
    text(
      "offer",
      two,
      cx - d * 0.36,
      cy - (n * fs * 1.1) / 2,
      d * 0.72,
      fs,
      sc.onAccent,
      "center",
      titleWeight,
      titleFont,
      { lineHeight: 1.1 },
    );
  };

  /** 머리글: 레트로 = 양옆 선, 프리미엄 = 금색 자간, 나머지 = 테두리 알약 */
  const topLabel = (t: string, y: number) => {
    if (!t) return 0;
    if (kind === "premium") {
      text("label", t.toUpperCase(), pad, y, cw, 30 * u, sc.accent, "left", "500", "latin", {
        letterSpacing: r(30 * u * 0.3),
      });
      return 30 * u * 1.4;
    }
    if (kind === "retro") {
      const fs = 34 * u;
      const tw = Math.min(cw * 0.7, measure(t, fs, bodyFont, "700", false, fs * 0.12) + fs * 0.6);
      text("label", t, pad, y, tw, fs, sc.ink, "left", "700", bodyFont, {
        letterSpacing: r(fs * 0.12),
      });
      rect("label-rule", pad + tw + fs * 0.3, y + fs * 0.62, cw - tw - fs * 0.3, 2.5 * u, {
        fill: sc.ink,
      });
      return fs * 1.3;
    }
    const fs = 30 * u;
    const pw = textWidth(t, fs) + fs * 2;
    const ph = fs * 2;
    rect("label-bg", pad, y, pw, ph, {
      fill: kind === "sport" ? sc.accent : clear,
      stroke: kind === "sport" ? undefined : sc.ink,
      strokeWidth: kind === "sport" ? undefined : r(2.5 * u),
      cornerRadius: r(ph / 2),
    });
    text(
      "label",
      t,
      pad,
      y + (ph - fs * 1.25) / 2,
      pw,
      fs,
      kind === "sport" ? sc.onAccent : sc.ink,
      "center",
      "700",
    );
    return ph;
  };

  if (slide.kind === "cover") {
    let y = pad * 0.85;
    y += topLabel(label || shop.name, y) + 40 * u;
    const titleH = H * (H > W * 1.1 ? 0.3 : 0.26);
    const th = headline(slide.title, pad, y, cw, 230 * u, "left", titleH);
    y += th + 24 * u;
    if (slide.body) {
      const fs = 42 * u;
      text("sub", slide.body, pad, y, cw, fs, sc.sub, "left", "500", bodyFont, {
        lineHeight: 1.35,
      });
      y += textHeight(slide.body, fs, cw, 1.35, bodyFont) + 30 * u;
    }
    const bottom = footY - 50 * u;
    if (cutout) {
      // 누끼: 제목 아래쪽에 살짝 걸치게 크게
      const top = Math.max(y - 60 * u, H * 0.38);
      photo(pad, top, cw, bottom - top);
    } else {
      const ph = bottom - y;
      const pw =
        kind === "pop" ? Math.min(cw, ph) : kind === "premium" ? Math.min(cw * 0.78, ph * 0.8) : cw;
      photo(
        kind === "pop" || kind === "premium"
          ? pad + (cw - pw) / 2 - (kind === "premium" ? 8 * u : 0)
          : pad,
        y + (kind === "premium" ? 16 * u : 0),
        pw,
        ph - (kind === "premium" ? 16 * u : 0),
      );
    }
    // 넘겨 보기 표시
    const d = 84 * u;
    L.push({
      id: "next-bg",
      kind: "ellipse",
      x: r(W - pad - d),
      y: r(bottom - d - 10 * u),
      width: r(d),
      height: r(d),
      fill: sc.accent,
    });
    text(
      "next",
      "→",
      W - pad - d,
      bottom - d - 10 * u + d * 0.2,
      d,
      d * 0.5,
      sc.onAccent,
      "center",
      "700",
      "gothic",
    );
    footer();
    return { background: sc.bg, layers: L };
  }

  if (slide.kind === "content") {
    let y = pad * 0.85;
    const sq = H < W * 1.1;
    const menus = slide.points.filter((p) => p.includes("|")).slice(0, 6);
    const chips = slide.points.filter((p) => !p.includes("|")).slice(0, 4);
    // 칸 높이에 맞춰 설명·항목 크기를 함께 조정
    const lay = (y: number, k: number, dry: boolean) => {
      let yy = y;
      if (slide.body) {
        const fs = 46 * u * k;
        if (!dry)
          text(
            "body",
            slide.body,
            pad,
            yy,
            cw,
            fs,
            dark ? sc.ink : sc.sub,
            "left",
            "500",
            bodyFont,
            { lineHeight: 1.5 },
          );
        yy += textHeight(slide.body, fs, cw, 1.5, bodyFont) + 44 * u * k;
      }
      if (menus.length) {
        const fsN = 42 * u * k;
        const fsP = 52 * u * k;
        const rowH = fsP * 1.9;
        menus.forEach((m, i) => {
          const [name, priceRaw] = m.split("|").map((s) => s.trim());
          const price = shortWon(priceRaw ?? "");
          const ry = yy + i * rowH;
          if (!dry) {
            text(
              `menu-${i}-n`,
              name,
              pad,
              ry + (rowH - fsN * 1.25) / 2,
              cw * 0.6,
              Math.min(fsN, fitFont(name, cw * 0.58, fsN)),
              sc.ink,
              "left",
              "700",
            );
            text(
              `menu-${i}-p`,
              price,
              pad + cw * 0.5,
              ry + (rowH - fsP * 1.25) / 2,
              cw * 0.5,
              Math.min(fsP, fitFont(price, cw * 0.48, fsP)),
              sc.accent,
              "right",
              titleWeight,
              serif ? titleFont : kind === "sport" ? "bubble" : "heavy",
            );
            rect(`menu-${i}-line`, pad, ry + rowH, cw, 1.5 * u, { fill: line });
          }
        });
        yy += menus.length * rowH + 40 * u * k;
      }
      if (chips.length) {
        const fs = 42 * u * k;
        const ph = fs * 2.2;
        chips.forEach((t, i) => {
          if (!dry) {
            rect(`chip-${i}-bg`, pad, yy, cw, ph, {
              fill: kind === "sport" ? sc.accent : tint,
              stroke: kind === "clean" ? "rgba(0,0,0,0.12)" : undefined,
              strokeWidth: kind === "clean" ? r(2 * u) : undefined,
              cornerRadius: kind === "retro" || kind === "premium" ? r(4 * u) : r(ph / 2),
            });
            L.push({
              id: `chip-${i}-dot`,
              kind: "ellipse",
              x: r(pad + fs * 0.8),
              y: r(yy + ph / 2 - fs * 0.16),
              width: r(fs * 0.32),
              height: r(fs * 0.32),
              fill: kind === "sport" ? sc.onAccent : sc.accent,
            });
            text(
              `chip-${i}`,
              t,
              pad + fs * 1.6,
              yy + (ph - fs * 1.25) / 2,
              cw - fs * 2.2,
              fs,
              kind === "sport" ? sc.onAccent : sc.ink,
              "left",
              "700",
            );
          }
          yy += ph + fs * 0.45;
        });
      }
      return yy - y;
    };
    const need = lay(0, 1, true);
    // 이 장의 사진이 있으면 맨 위에. 글이 덜 줄어들게 사진 높이를 글 양에 맞춘다 (번호·제목도 조금 작게)
    const withPhoto = Boolean(image);
    const nfs = (withPhoto ? (sq ? 64 : 80) : sq ? 90 : 130) * u;
    const tMax = (withPhoto ? (sq ? 76 : 96) : sq ? 96 : 120) * u;
    if (withPhoto) {
      const titleEst = nfs * 1.05 + 20 * u + slide.title.split("\n").length * tMax * 1.1 + 80 * u;
      const ph = Math.max(
        H * (sq ? 0.2 : 0.24),
        Math.min(H * (sq ? 0.3 : 0.36), footY - 60 * u - y - 36 * u - titleEst - need * 0.9),
      );
      const pw =
        kind === "pop" ? Math.min(cw, ph) : kind === "premium" ? Math.min(cw * 0.8, ph * 1.8) : cw;
      photo(
        pad + (cw - pw) / 2 - (kind === "premium" ? 8 * u : 0),
        y + (kind === "premium" ? 16 * u : 0),
        pw,
        ph - (kind === "premium" ? 16 * u : 0),
      );
      y += ph + 36 * u;
    }
    // 큰 번호
    text(
      "num",
      String(index).padStart(2, "0"),
      pad,
      y,
      cw * 0.5,
      nfs,
      sc.accent,
      "left",
      titleWeight,
      titleFont,
      { lineHeight: 1 },
    );
    y += nfs * 1.05 + 20 * u;
    const th = headline(
      slide.title,
      pad,
      y,
      cw,
      tMax,
      "left",
      H * (withPhoto ? 0.13 : sq ? 0.17 : 0.2),
    );
    y += th + 30 * u;
    rect("title-bar", pad, y, 90 * u, 8 * u);
    y += 50 * u;
    const avail = footY - 60 * u - y;
    // 칸 높이에 맞춰 설명·항목 크기를 함께 조정
    const k = Math.max(0.5, Math.min(menus.length ? 1.7 : 1.3, (avail * 0.94) / Math.max(1, need)));
    lay(y, k, false);
    footer();
    return { background: sc.bg, layers: L };
  }

  // 마지막 장: 마무리 제목 + 혜택 + 연락처
  let y = pad * 0.85;
  y += topLabel(shop.name || label, y) + 50 * u;
  const side = Boolean(shop.benefit) && kind !== "premium";
  const th = headline(slide.title, pad, y, cw * (side ? 0.66 : 1), 160 * u, "left", H * 0.24);
  if (side) offer(shop.benefit, W - pad - 150 * u, y + th * 0.45, 300 * u);
  y += Math.max(th, side ? 260 * u : 0) + 30 * u;
  if (shop.benefit && !side) {
    // 프리미엄: 금색 테두리 상자를 제목 아래에
    const fs = 44 * u;
    const pw = Math.min(cw, textWidth(shop.benefit, fs) + fs * 2.4);
    offer(shop.benefit, pad + pw / 2, y + fs * 1.1, pw / 1.6);
    y += fs * 2.2 + 40 * u;
  }
  if (slide.body) {
    const fs = 44 * u;
    text("body", slide.body, pad, y, cw, fs, dark ? sc.ink : sc.sub, "left", "500", bodyFont, {
      lineHeight: 1.5,
    });
    y += textHeight(slide.body, fs, cw, 1.5, bodyFont) + 50 * u;
  }
  const rows = [
    ["전화", shop.phone],
    ["주소", shop.address],
    ["기간", shop.period],
  ].filter(([, v]) => v);
  if (rows.length) {
    rect("info-top", pad, y, cw, kind === "premium" ? 1.5 * u : 4 * u, {
      fill: kind === "premium" ? sc.accent : sc.ink,
    });
    y += 40 * u;
    const avail = footY - 60 * u - y;
    const rowH = Math.min(190 * u, avail / rows.length);
    rows.forEach(([k, v], i) => {
      const ry = y + i * rowH;
      const big = k === "전화";
      const fs = big
        ? Math.min(78 * u, fitFont(v, cw * 0.74, 78 * u))
        : Math.min(50 * u, fitFont(v, cw * 0.74 * 1.8, 50 * u));
      const lf = 30 * u;
      const lw = lf * 3.4;
      rect(`info-${i}-lbg`, pad, ry + (rowH - lf * 1.9) / 2, lw, lf * 1.9, {
        fill: kind === "premium" ? clear : sc.accent,
        stroke: kind === "premium" ? sc.accent : undefined,
        strokeWidth: kind === "premium" ? r(1.5 * u) : undefined,
        cornerRadius: kind === "retro" || kind === "premium" ? r(4 * u) : r(lf),
      });
      text(
        `info-${i}-l`,
        k,
        pad,
        ry + (rowH - lf * 1.25) / 2,
        lw,
        lf,
        kind === "premium" ? sc.accent : sc.onAccent,
        "center",
        "700",
      );
      text(
        `info-${i}`,
        v,
        pad + lw + 30 * u,
        ry + (rowH - fs * 1.25) / 2,
        cw - lw - 30 * u,
        fs,
        sc.ink,
        "left",
        big ? titleWeight : "500",
        big ? (serif ? titleFont : bodyFont) : bodyFont,
      );
    });
  }
  footer();
  return { background: sc.bg, layers: L };
}
