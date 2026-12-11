import type { BannerSize, FontKey, Layer, ShapeLayer, TextLayer } from "../banner-editor/templates";
import {
  badge,
  deepen,
  gradientTitle,
  phoneBand,
  pillChecklist,
  type PartColors,
} from "../banner-editor/parts";
import type { Content } from "./copy";
import type { LayoutPlan } from "./layoutPlan";
import { bgLayer, fitFont, photoLayer, shortWon, textHeight, textWidth } from "./compose";
import { bandHeight, sceneZones } from "../scene3d/spec";

/**
 * AI 배치 설계도(layoutPlan.ts)대로 배너를 그린다 (2026-10-27 사용자 지시 B).
 * 사진 자리(전체 배경·위·아래·옆·누끼·정보 사이)와 정보 칸 순서·모양·색·제목 연출을 설계도에서 받아,
 * 글 칸 높이에 맞춰 한 번에 줄이거나 키운다. 글·숫자는 언제나 사장님 정보(Content).
 * 좌표는 실제 픽셀, u = 짧은 변 1080 기준 배율. 레이어 이름은 다시 그려도 같게 (검수 고침이 다시 맞게).
 */

type Out = { background: string; layers: Layer[] };
type Box = { x: number; y: number; w: number; h: number };
type Piece = { layers: Layer[]; h: number };
type Block = LayoutPlan["blocks"][number] | "title" | "photo";
const r = Math.round;

function lum(hex: string): number {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return 0.5;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
/**
 * reserve = 사진이 아직 오는 중: 사진 자리를 비워 둔 채 그린다 (사진이 와도 배치가 바뀌지 않게).
 * scene = 3D 디자인 배너 (2026-11-11): 제목·혜택 숫자·소품은 3D 장면 그림(scene.src, 화면 전체 투명 PNG)이 맡고,
 *   여기서는 머리글·알약 한 줄·정보 칸·전화 띠만 평면으로 그린다 (자리 = scene3d/spec sceneZones). src 가 아직 없으면 평면만 먼저.
 */
export function composeFree(
  plan: LayoutPlan,
  c: Content,
  size: BannerSize,
  image: string | null,
  cutout: string | null,
  accentOverride: string | null = null,
  reserve = false,
  scene: { src: string | null } | null = null,
): Out {
  const W = size.width;
  const H = size.height;
  const u = Math.min(W, H) / 1080;
  const land = W / H > 1.6;
  const tall = H / W >= 2;
  const square = H / W < 1.2;
  const accent = accentOverride ?? plan.accent;
  const L: Layer[] = [
    bgLayer(
      W,
      H,
      plan.bg2 && plan.bg2 !== plan.bg ? { from: plan.bg, to: plan.bg2, dir: "vertical" } : plan.bg,
    ),
  ];

  // ── 사진 자리 정하기 (사진이 없으면 글자만) ──
  let place = plan.photo;
  if ((!image && !cutout && !reserve) || scene) place = "none";
  if (place === "cutout" && !cutout && !reserve) place = land ? "right" : "top";
  if (
    land &&
    (place === "top" || place === "bottom" || place === "inset_round" || place === "inset_arch")
  )
    place = "right";
  if (tall && (place === "left" || place === "right")) place = "top";
  // 둥근·아치 작은 사진은 배너 가운데 둥 떠 보여서 쓰지 않는다 (2026-11-12 사용자 지시):
  // 제목 아래 가로를 꽉 채운 사진 띠(middle)로. 가로 현수막은 위에서 이미 오른쪽 판으로 바뀜
  const middle = place === "inset_round" || place === "inset_arch";
  const fullBg = place === "full_bg";
  const dark = fullBg || lum(plan.bg) < 0.4;
  let ink = plan.ink;
  if (fullBg) ink = "#ffffff";
  else if (contrast(ink, plan.bg) < 4) ink = dark ? "#ffffff" : "#161616";
  const soft = rgba(ink.length === 7 ? ink : "#161616", 0.72);
  const onAccent =
    contrast(plan.onAccent, accent) >= 3
      ? plan.onAccent
      : lum(accent) > 0.5
        ? "#161616"
        : "#ffffff";
  const col: PartColors = { main: accent, onMain: onAccent, ink, accent };
  const pillCol: PartColors = dark
    ? { main: "#ffffff", onMain: "#161616", ink, accent }
    : { main: ink, onMain: lum(ink) < 0.4 ? "#ffffff" : "#161616", ink, accent };

  /** 사진 칸. 사진이 아직 없고 자리만 잡아 둘 때는 옅은 판을 둔다 ("사진 넣기" 글자 대신) */
  const pic = (
    x: number,
    y: number,
    w: number,
    h: number,
    extra: Parameters<typeof photoLayer>[5] = {},
  ): Layer =>
    image || !reserve
      ? photoLayer(image, x, y, w, h, extra)
      : ({
          id: "photo",
          kind: "rect",
          x: r(x),
          y: r(y),
          width: r(w),
          height: r(h),
          fill: {
            from: rgba(accent, 0.22),
            to: rgba(plan.ink.length === 7 ? plan.ink : "#161616", 0.12),
            dir: "diagonal",
          },
          cornerRadius: extra.cornerRadius,
          locked: true,
        } as ShapeLayer);
  const pad = Math.min(W, H) * (plan.direction === "quiet_luxe" ? 0.1 : 0.07);
  const hasContact = Boolean(c.phone || c.name);
  const bandOn = (scene ? true : plan.blocks.includes("contact_band")) && hasContact;
  const bandH = bandOn ? Math.min(H * (land ? 0.2 : 0.12), 300 * u) : 0;
  const bottom = H - bandH;
  const share = plan.photoShare / 100;
  let text: Box = { x: pad, y: pad, w: W - pad * 2, h: bottom - pad * 2 };
  let photoBox: Box | null = null;
  const zones = scene ? sceneZones(size, bandHeight(size)) : null;
  /** 3D 배너에서 글을 가운데로 모으는 세로 배치인지 (정사각·가로 현수막은 왼쪽 정렬) */
  const sceneCenter = !land && !square;
  if (zones) text = bandOn ? zones.info : { ...zones.info, h: zones.info.h + bandHeight(size) };

  if (place === "full_bg") {
    L.push(pic(0, 0, W, H, { locked: true }));
    L.push({
      id: "fr-shade",
      kind: "rect",
      x: 0,
      y: 0,
      width: W,
      height: H,
      fill: { from: "rgba(0,0,0,0.25)", to: "rgba(0,0,0,0.78)", dir: "vertical" },
      locked: true,
      stretch: true,
    });
  } else if (place === "top" || place === "bottom") {
    const ph = bottom * share;
    photoBox = { x: 0, y: place === "top" ? 0 : bottom - ph, w: W, h: ph };
    L.push(pic(photoBox.x, photoBox.y, photoBox.w, photoBox.h, { locked: true }));
    text = {
      x: pad,
      y: place === "top" ? ph + pad * 0.8 : pad,
      w: W - pad * 2,
      h: bottom - ph - pad * 1.8,
    };
  } else if (place === "left" || place === "right") {
    const pw = W * share;
    photoBox = { x: place === "left" ? 0 : W - pw, y: 0, w: pw, h: bottom };
    L.push(pic(photoBox.x, photoBox.y, photoBox.w, photoBox.h, { locked: true }));
    text = {
      x: place === "left" ? pw + pad : pad,
      y: pad,
      w: W - pw - pad * 2,
      h: bottom - pad * 2,
    };
  } else if (place === "cutout") {
    // 주인공 누끼는 아래쪽(가로·정사각은 오른쪽)에 크게, 글 칸과 살짝 겹쳐 앞에 놓는다 (뒤에 판을 깔지 않음)
    if (!tall) {
      const cw = W * share;
      photoBox = { x: W - cw - pad * 0.5, y: pad * 0.5, w: cw, h: bottom - pad * 0.5 };
      text = { x: pad, y: pad, w: W - cw - pad * 1.6, h: bottom - pad * 2 };
    } else {
      const ch = bottom * share;
      photoBox = { x: pad, y: bottom - ch, w: W - pad * 2, h: ch };
      text = { x: pad, y: pad, w: W - pad * 2, h: bottom - ch - pad * 1.2 + ch * 0.12 };
    }
  }

  // ── 장식 ──
  const decor: Layer[] = [];
  if (plan.decor === "rays") {
    decor.push({
      id: "fr-ray-0",
      kind: "rect",
      x: r(-W * 0.2),
      y: r(H * 0.22),
      width: r(W * 1.4),
      height: r(6 * u),
      fill: { from: "rgba(255,255,255,0)", to: accent, dir: "horizontal" },
      rotation: -12,
      opacity: 0.35,
      locked: true,
    });
    decor.push({
      id: "fr-ray-1",
      kind: "rect",
      x: r(-W * 0.2),
      y: r(H * 0.24),
      width: r(W * 1.4),
      height: r(2 * u),
      fill: { from: accent, to: "rgba(255,255,255,0)", dir: "horizontal" },
      rotation: -12,
      opacity: 0.35,
      locked: true,
    });
  } else if (plan.decor === "frame") {
    const f = pad * 0.42;
    decor.push({
      id: "fr-frame",
      kind: "rect",
      x: r(f),
      y: r(f),
      width: r(W - f * 2),
      height: r(bottom - f * 2),
      fill: "rgba(0,0,0,0)",
      stroke: rgba(accent, 0.6),
      strokeWidth: Math.max(2, r(3 * u)),
      locked: true,
      stretch: true,
    });
  } else if (plan.decor === "dots") {
    for (let i = 0; i < 3; i++)
      decor.push({
        id: `fr-dot-${i}`,
        kind: "ellipse",
        x: r(W - pad * 0.9 - i * 34 * u),
        y: r(pad * 0.55),
        width: r(16 * u),
        height: r(16 * u),
        fill: i === 0 ? accent : rgba(accent, 0.45),
      });
  } else if (plan.decor === "corner_marks") {
    const m = pad * 0.45;
    const len = 70 * u;
    const t = Math.max(2, r(4 * u));
    for (const [i, [x, y, sx, sy]] of (
      [
        [m, m, 1, 1],
        [W - m, m, -1, 1],
        [m, bottom - m, 1, -1],
        [W - m, bottom - m, -1, -1],
      ] as const
    ).entries()) {
      decor.push({
        id: `fr-cm-${i}h`,
        kind: "rect",
        x: r(sx > 0 ? x : x - len),
        y: r(sy > 0 ? y : y - t),
        width: r(len),
        height: t,
        fill: accent,
        locked: true,
      });
      decor.push({
        id: `fr-cm-${i}v`,
        kind: "rect",
        x: r(sx > 0 ? x : x - t),
        y: r(sy > 0 ? y : y - len),
        width: t,
        height: r(len),
        fill: accent,
        locked: true,
      });
    }
  }
  if (!scene) L.push(...decor);
  if (scene?.src)
    L.push({
      id: "fr-scene",
      kind: "image",
      src: scene.src,
      x: 0,
      y: 0,
      width: W,
      height: H,
      locked: true,
    });

  // ── 정보 칸 순서 (사장님 정보가 있는데 설계도에 빠진 칸은 채우고, 정보가 없는 칸은 뺀다) ──
  const menus = (c.menus ?? []).filter((m) => m.name.trim() && /\d/.test(m.price)).slice(0, 6);
  const points = (c.points ?? []).filter((t) => t.trim()).slice(0, 4);
  // 동그란 혜택 배지는 쓰지 않는다 (2026-11-12 사용자 지시 "동그란거 저런거 넣지마"): offer_badge 는 띠로 그린다
  const num = null as { big: string; small: string } | null;
  let order: Block[] = plan.blocks.filter((b) => b !== "contact_band" && b !== "label");
  const has = (...b: Block[]) => order.some((x) => b.includes(x));
  // 빠진 칸은 기간·연락처 앞에 끼운다 (연락처가 늘 맨 아래)
  const insert = (b: Block) => {
    const at = order.findIndex((x) => x === "period" || x === "contact_line");
    if (at < 0) order.push(b);
    else order.splice(at, 0, b);
  };
  if (points.length && !has("checklist", "chips")) insert("checklist");
  if (menus.length && !has("prices", "price_tiles")) insert("prices");
  if (c.offer && !has("offer_badge", "offer_band")) insert(num ? "offer_badge" : "offer_band");
  if (c.period && !has("period"))
    order.splice(
      Math.max(0, order.indexOf("contact_line") < 0 ? order.length : order.indexOf("contact_line")),
      0,
      "period",
    );
  if (hasContact && !bandOn && !has("contact_line")) order.push("contact_line");
  order = order.map((b) => (b === "offer_badge" && !num ? "offer_band" : b));
  order = order.filter((b) => {
    if (b === "prices" || b === "price_tiles") return menus.length > 0;
    if (b === "offer_badge" || b === "offer_band") return Boolean(c.offer);
    if (b === "checklist" || b === "chips") return points.length > 0;
    if (b === "period") return Boolean(c.period);
    if (b === "sub") return Boolean(c.sub);
    if (b === "contact_line") return hasContact && !bandOn;
    return true;
  });
  // 가격 칸·장점 칸은 하나씩만
  const seen = new Set<string>();
  order = order.filter((b) => {
    const g =
      b === "price_tiles"
        ? "prices"
        : b === "chips"
          ? "checklist"
          : b === "offer_badge"
            ? "offer_band"
            : b;
    if (seen.has(g) && g !== "rule") return false;
    seen.add(g);
    return true;
  });
  // 3D 배너: 혜택 문장(없으면 부제)은 제목과 주인공 사이 알약 한 줄로 가고, 숫자는 3D 주인공이 맡는다
  const chipText = scene ? (c.offer || c.sub || "").trim() : "";
  if (scene)
    order = order.filter(
      (b) => b !== "rule" && !(c.offer ? b === "offer_badge" || b === "offer_band" : b === "sub"),
    );
  // 혜택 배지는 사진이 있으면 사진 모서리에 띄운다
  const floatBadge = order.includes("offer_badge") && Boolean(photoBox) && place !== "cutout";
  if (floatBadge) order = order.filter((b) => b !== "offer_badge");
  const flow: Block[] = scene
    ? order
    : [
        ...(plan.blocks.includes("label") && c.label ? (["label"] as Block[]) : []),
        "title",
        ...order,
      ];

  const align: "left" | "center" = scene ? (sceneCenter ? "center" : "left") : plan.titleAlign;
  const small = (k: number): BannerSize => ({ ...size, width: W * k, height: H * k });
  const T = (
    id: string,
    t: string,
    x: number,
    y: number,
    w: number,
    fs: number,
    fill: string,
    o: Partial<TextLayer> = {},
  ): TextLayer => ({
    id,
    kind: "text",
    text: t,
    x: r(x),
    y: r(y),
    width: r(w),
    fontSize: r(fs),
    fontWeight: "600",
    font: "gothic",
    fill,
    align,
    lineHeight: 1.3,
    ...o,
  });

  /** 칸 하나를 (x, y, w) 에 배율 k 로 그려 본다 */
  function piece(b: Block, x: number, y: number, w: number, k: number): Piece {
    const out: Layer[] = [];
    if (b === "label") {
      const fs = 30 * u * k;
      const t = (c.label || "").toUpperCase();
      // 자간까지 넣어 한 줄에 들어가게
      const f = Math.min(fs, (w * 0.92) / Math.max(1, textWidth(t, 1) + 0.28 * t.length));
      out.push(
        T("fr-label", t, x, y, w, f, accent, { fontWeight: "700", letterSpacing: r(f * 0.28) }),
      );
      return { layers: out, h: f * 1.3 };
    }
    if (b === "title") {
      const lines = c.title.split("\n").filter(Boolean);
      const base = { xl: 230, l: 175, m: 135 }[plan.titleSize] * u * k;
      const font: FontKey = plan.titleFont;
      if (plan.titleStyle === "gradient_line2" && lines.length > 1) {
        const p = gradientTitle(
          small(k),
          { x, y, w },
          lines.join("\n"),
          { ...col, ink },
          { font, to: deepen(accent) },
        );
        return { layers: p.layers.map((l) => ({ ...l, align }) as Layer), h: p.height };
      }
      let yy = y;
      lines.forEach((ln, i) => {
        const last = lines.length > 1 && i === lines.length - 1;
        const fs = Math.min(
          base * (last && plan.titleSize !== "m" ? 1.08 : 1),
          fitFont(ln, w, base * 1.2),
        );
        const weight: TextLayer["fontWeight"] =
          font === "gothic" ? "800" : font === "serif" ? "700" : "400";
        if (last && plan.titleStyle === "box_line2") {
          const tw = Math.min(w, textWidth(ln, fs) + fs * 0.5);
          const bx = align === "center" ? x + (w - tw) / 2 : x;
          out.push({
            id: `fr-title-box`,
            kind: "rect",
            x: r(bx),
            y: r(yy + fs * 0.06),
            width: r(tw),
            height: r(fs * 1.12),
            fill: accent,
          } as ShapeLayer);
          out.push(
            T(`fr-title-${i}`, ln, bx, yy, tw, fs, onAccent, {
              font,
              fontWeight: weight,
              lineHeight: 1.15,
              align: "center",
            }),
          );
        } else {
          const fill = last && plan.titleStyle !== "plain" ? accent : ink;
          const outline = plan.titleStyle === "outline" && !last && lines.length > 1;
          out.push(
            T(`fr-title-${i}`, ln, x, yy, w, fs, outline ? "rgba(0,0,0,0)" : fill, {
              font,
              fontWeight: weight,
              lineHeight: 1.15,
              letterSpacing: r(-fs * 0.02),
              ...(outline
                ? { stroke: ink, strokeWidth: Math.max(2, r(fs * 0.035)), hollow: true }
                : {}),
            }),
          );
        }
        yy += fs * 1.16;
      });
      return { layers: out, h: yy - y };
    }
    if (b === "sub") {
      const fs = 38 * u * k;
      out.push(
        T("fr-sub", c.sub ?? "", x, y, w, Math.min(fs, fitFont(c.sub ?? "", w, fs)), soft, {
          fontWeight: "500",
        }),
      );
      return { layers: out, h: textHeight(c.sub ?? "", fs, w, 1.3) };
    }
    if (b === "photo") {
      const ph = Math.min(w * 0.75, text.h * share * (tall ? 1 : 0.6));
      const pw = Math.min(w, ph * 1.25);
      const px = align === "center" ? x + (w - pw) / 2 : x;
      out.push(
        pic(px, y, pw, ph, {
          cornerRadius: place === "inset_arch" ? [pw / 2, pw / 2, r(12 * u), r(12 * u)] : r(28 * u),
        }),
      );
      return { layers: out, h: ph };
    }
    if (b === "checklist") {
      // 3D 배너: 칸이 좁은데 배율만 커지면 알약만 커지고 글자는 작아 보이므로, 가장 긴 줄이 알약에 차는 크기까지만 키운다
      const longest = Math.max(1, ...points.map((t) => textWidth(t, 1)));
      const kk = scene ? Math.min(k, w / (0.38 * longest + 1.5) / (120 * u)) : k;
      const p = pillChecklist(small(kk), { x, y, w }, points, pillCol);
      return { layers: p.layers, h: p.height };
    }
    if (b === "chips") {
      const fs = 32 * u * k;
      const ph = fs * 2;
      const gap = 14 * u * k;
      const widths = points.map((t) => textWidth(t, fs) + fs * 1.6);
      const rows: number[][] = [[]];
      let lineW = 0;
      widths.forEach((cw, i) => {
        if (lineW + cw > w && rows[rows.length - 1].length) {
          rows.push([]);
          lineW = 0;
        }
        rows[rows.length - 1].push(i);
        lineW += cw + gap;
      });
      rows.forEach((row, ri) => {
        const rw = row.reduce((n, i) => n + widths[i] + gap, -gap);
        let cx = align === "center" ? x + (w - rw) / 2 : x;
        for (const i of row) {
          const cy = y + ri * (ph + gap);
          out.push({
            id: `fr-chip-${i}`,
            kind: "rect",
            x: r(cx),
            y: r(cy),
            width: r(widths[i]),
            height: r(ph),
            fill: "rgba(0,0,0,0)",
            stroke: accent,
            strokeWidth: Math.max(2, r(3 * u * k)),
            cornerRadius: r(ph / 2),
          } as ShapeLayer);
          out.push(
            T(`fr-chip-${i}-t`, points[i], cx, cy + (ph - fs * 1.3) / 2, widths[i], fs, ink, {
              align: "center",
              fontWeight: "700",
            }),
          );
          cx += widths[i] + gap;
        }
      });
      return { layers: out, h: rows.length * (ph + gap) - gap };
    }
    if (b === "prices") {
      const fsN = 38 * u * k;
      const fsP = 62 * u * k;
      const rowH = fsP * 1.45;
      // 3D 배너는 가격 줄을 둥근 카드에 담는다 (입체 장면과 어울리게 살짝 떠 보이는 판)
      const cp = scene ? 40 * u * k : 0;
      const cv = scene ? 14 * u * k : 0;
      if (scene)
        out.push({
          id: "fr-menu-card",
          kind: "rect",
          x: r(x),
          y: r(y),
          width: r(w),
          height: r(menus.length * rowH + cv * 2),
          cornerRadius: r(40 * u * k),
          fill: dark ? "rgba(255,255,255,0.09)" : "rgba(255,255,255,0.74)",
          ...(dark ? { stroke: "rgba(255,255,255,0.18)", strokeWidth: Math.max(1, r(2 * u)) } : {}),
          shadow: {
            color: dark ? "rgba(0,0,0,0.35)" : rgba(deepen(accent, 0.5), 0.18),
            blur: r(44 * u),
            y: r(18 * u),
          },
        } as ShapeLayer);
      const ix = x + cp;
      const iw = w - cp * 2;
      menus.forEach((m, i) => {
        const yy = y + cv + i * rowH;
        const price = shortWon(m.price);
        out.push(
          T(
            `fr-menu-${i}-n`,
            m.name,
            ix,
            yy + (rowH - fsN * 1.3) / 2,
            iw * 0.55,
            Math.min(fsN, fitFont(m.name, iw * 0.52, fsN)),
            ink,
            { align: "left", fontWeight: "600" },
          ),
        );
        out.push(
          T(
            `fr-menu-${i}-p`,
            price,
            ix + iw * 0.4,
            yy + (rowH - fsP * 1.15) / 2,
            iw * 0.6,
            Math.min(fsP, fitFont(price, iw * 0.56, fsP)),
            contrast(accent, dark ? plan.bg : "#ffffff") >= 2.2 ? accent : ink,
            { align: "right", font: "display", fontWeight: "400", lineHeight: 1.15 },
          ),
        );
        if (i < menus.length - 1)
          out.push({
            id: `fr-menu-${i}-l`,
            kind: "rect",
            x: r(ix),
            y: r(yy + rowH),
            width: r(iw),
            height: Math.max(1, r(2 * u)),
            fill: rgba(ink, 0.16),
          } as ShapeLayer);
      });
      return { layers: out, h: menus.length * rowH + cv * 2 };
    }
    if (b === "price_tiles") {
      const cols = menus.length === 1 ? 1 : 2;
      const gap = 18 * u * k;
      const tw = (w - gap * (cols - 1)) / cols;
      const th = 190 * u * k;
      menus.forEach((m, i) => {
        const tx = x + (i % cols) * (tw + gap);
        const ty = y + Math.floor(i / cols) * (th + gap);
        const price = shortWon(m.price);
        out.push({
          id: `fr-tile-${i}`,
          kind: "rect",
          x: r(tx),
          y: r(ty),
          width: r(tw),
          height: r(th),
          fill: dark ? "rgba(255,255,255,0.1)" : rgba(ink, 0.06),
          cornerRadius: r(20 * u * k),
        } as ShapeLayer);
        out.push(
          T(
            `fr-tile-${i}-n`,
            m.name,
            tx,
            ty + th * 0.16,
            tw,
            Math.min(34 * u * k, fitFont(m.name, tw * 0.86, 34 * u * k)),
            soft,
            { align: "center", fontWeight: "600" },
          ),
        );
        out.push(
          T(
            `fr-tile-${i}-p`,
            price,
            tx,
            ty + th * 0.44,
            tw,
            Math.min(76 * u * k, fitFont(price, tw * 0.86, 76 * u * k)),
            accent,
            { align: "center", font: "display", fontWeight: "400", lineHeight: 1.1 },
          ),
        );
      });
      const rows = Math.ceil(menus.length / cols);
      return { layers: out, h: rows * th + (rows - 1) * gap };
    }
    if (b === "offer_badge" && num) {
      const d = Math.min(w, 300 * u * k);
      const p = badge(
        small(k),
        { x: align === "center" ? x + (w - d) / 2 : x, y, w: d },
        num.big,
        num.small,
        col,
      );
      return { layers: p.layers, h: p.height };
    }
    if (b === "offer_band" || b === "offer_badge") {
      const fs = 44 * u * k;
      const h = fs * 2.1;
      out.push({
        id: "fr-offer-bg",
        kind: "rect",
        x: r(x),
        y: r(y),
        width: r(w),
        height: r(h),
        fill: { from: accent, to: deepen(accent), dir: "horizontal" },
        cornerRadius: r(h / 2),
      } as ShapeLayer);
      out.push(
        T(
          "fr-offer",
          c.offer ?? "",
          x,
          y + (h - fs * 1.3) / 2,
          w,
          Math.min(fs, fitFont(c.offer ?? "", w * 0.88, fs)),
          onAccent,
          { align: "center", fontWeight: "800" },
        ),
      );
      return { layers: out, h };
    }
    if (b === "period") {
      const fs = 34 * u * k;
      out.push(
        T("fr-period", c.period ?? "", x, y, w, fs, accent, {
          fontWeight: "700",
          letterSpacing: r(fs * 0.06),
        }),
      );
      return { layers: out, h: fs * 1.3 };
    }
    if (b === "contact_line") {
      const fp = Math.min(70 * u * k, fitFont(c.phone || c.name || "", w, 70 * u * k));
      const fs = 28 * u * k;
      const meta = [c.phone ? c.name : "", c.address].filter(Boolean).join("  ·  ");
      out.push(
        T("fr-phone", c.phone || c.name || "", x, y, w, fp, ink, {
          font: "gothic",
          fontWeight: "800",
          letterSpacing: r(fp * 0.02),
        }),
      );
      if (meta)
        out.push(
          T("fr-meta", meta, x, y + fp * 1.25, w, Math.min(fs, fitFont(meta, w, fs)), soft, {
            fontWeight: "500",
          }),
        );
      return { layers: out, h: fp * 1.25 + (meta ? fs * 1.4 : 0) };
    }
    if (b === "rule") {
      const rw = align === "center" ? w * 0.3 : w * 0.4;
      out.push({
        id: "fr-rule",
        kind: "rect",
        x: r(align === "center" ? x + (w - rw) / 2 : x),
        y: r(y),
        width: r(rw),
        height: Math.max(2, r(3 * u * k)),
        fill: accent,
      } as ShapeLayer);
      return { layers: out, h: 3 * u * k };
    }
    return { layers: [], h: 0 };
  }

  // ── 글 칸에 맞춰 배율 정하기 (넓은 칸이면 제목 단 | 정보 단 두 단으로) ──
  const GAP = 38 * u;
  const measure = (items: Block[], w: number, k: number) =>
    items.reduce((n, b) => n + piece(b, 0, 0, w, k).h, 0) + GAP * k * (items.length - 1);
  function fitK(items: Block[], box: Box) {
    const m = (k: number) => measure(items, box.w, k);
    // 3D 배너는 정보가 적을 때 글자를 더 키워 아래 칸을 채운다
    const top = scene ? 1.9 : 1.5;
    let k = Math.max(0.45, Math.min(top, box.h / Math.max(1, m(1))));
    k = Math.max(0.45, Math.min(top, k * Math.min(1.15, box.h / Math.max(1, m(k)))));
    if (m(k) > box.h) k = Math.max(0.45, k * (box.h / m(k)));
    return k;
  }
  function place1(items: Block[], box: Box) {
    if (!items.length) return;
    const measureAt = (kk: number) => measure(items, box.w, kk);
    const k = fitK(items, box);
    const used = measureAt(k);
    const extra = Math.max(0, box.h - used);
    // 남는 자리: 고급형은 위아래 여백으로, 나머지는 칸 사이를 조금 넓히고 남으면 가운데로
    const gap =
      GAP * k +
      (plan.direction === "quiet_luxe"
        ? 0
        : Math.min(extra / Math.max(1, items.length - 1), GAP * 1.6));
    const total = used + (gap - GAP * k) * (items.length - 1);
    let y = box.y + Math.max(0, (box.h - total) / 2);
    for (const b of items) {
      const p = piece(b, box.x, y, box.w, k);
      L.push(...p.layers);
      y += p.h + gap;
    }
  }
  const HEAD: Block[] = ["label", "title", "sub", "rule", "photo"];
  const head = flow.filter((b) => HEAD.includes(b));
  const rest = flow.filter((b) => !HEAD.includes(b));
  // 넓은 칸이거나, 한 단으로는 글자가 너무 작아지는 포스터·정사각이면 두 단
  const twoCols =
    rest.length > 0 &&
    (text.w / text.h > 1.25 || (!tall && text.w / text.h > 0.7 && fitK(flow, text) < 0.62));
  if (scene && zones) {
    // 머리글 · 알약 한 줄 (제목과 주인공 사이)
    if (c.label) {
      const t = c.label.toUpperCase();
      const f = Math.min(
        zones.label.h,
        (zones.label.w * 0.92) / Math.max(1, textWidth(t, 1) + 0.4 * t.length),
      );
      L.push(
        T(
          "fr-label",
          t,
          zones.label.x,
          zones.label.y,
          zones.label.w,
          f,
          contrast(accent, plan.bg) >= 2 ? accent : ink,
          { fontWeight: "700", letterSpacing: r(f * 0.4) },
        ),
      );
    }
    if (chipText) {
      const zc = zones.chip;
      const fs = Math.min(zc.h * 0.46, fitFont(chipText, zc.w * 0.82, zc.h * 0.46));
      const pw = Math.min(zc.w, textWidth(chipText, fs) + zc.h * 1.2);
      const px = sceneCenter ? zc.x + (zc.w - pw) / 2 : zc.x;
      const chipInk = dark ? accent : lum(ink) < 0.4 ? "#ffffff" : "#161616";
      L.push({
        id: "fr-chip-bg",
        kind: "rect",
        x: r(px),
        y: r(zc.y),
        width: r(pw),
        height: r(zc.h),
        cornerRadius: r(zc.h / 2),
        fill: dark ? rgba(plan.bg, 0.6) : ink,
        ...(dark
          ? { stroke: accent, strokeWidth: Math.max(2, r(3 * u)) }
          : { shadow: { color: rgba(deepen(accent, 0.5), 0.26), blur: r(26 * u), y: r(10 * u) } }),
      } as ShapeLayer);
      L.push(
        T(
          "fr-chip",
          chipText,
          px,
          zc.y + (zc.h - fs * 1.3) / 2,
          pw,
          fs,
          contrast(chipInk, dark ? plan.bg : ink) >= 2.5 ? chipInk : "#ffffff",
          { align: "center", fontWeight: "700" },
        ),
      );
    }
    // 정보 칸: 한 단으로 글자가 너무 작아지면 높이가 비슷하게 두 단으로 나눈다
    const wide =
      flow.length > 1 &&
      (text.w / text.h > 1.25 || (!tall && text.w / text.h > 0.7 && fitK(flow, text) < 0.62));
    if (wide) {
      const g = pad * 0.8;
      const cw = (text.w - g) / 2;
      const hs = flow.map((b) => piece(b, 0, 0, cw, 1).h + GAP);
      const all = hs.reduce((a, b) => a + b, 0);
      let cut = 1;
      let best = Infinity;
      for (let i = 1, left = 0; i < flow.length; i++) {
        left += hs[i - 1];
        const d = Math.abs(all - left * 2);
        if (d < best) {
          best = d;
          cut = i;
        }
      }
      place1(flow.slice(0, cut), { x: text.x, y: text.y, w: cw, h: text.h });
      place1(flow.slice(cut), { x: text.x + cw + g, y: text.y, w: cw, h: text.h });
    } else place1(flow, text);
  } else if (middle) {
    // 머리(머리글·제목·부제) → 가로 꽉 찬 사진 띠 → 정보 (사진 높이 = 글 칸의 photoShare, 30~46%)
    const top: Block[] = flow.filter((b) => b === "label" || b === "title" || b === "sub");
    const below = flow.filter((b) => !top.includes(b));
    const avail = text.h;
    const ph = avail * (tall ? Math.min(0.46, Math.max(0.3, share)) : 0.3);
    const left = avail - ph - pad * 1.6;
    const want = (items: Block[]) => Math.max(1, measure(items, text.w, 1));
    const hh = below.length
      ? Math.max(left * 0.3, Math.min(left * 0.5, (left * want(top)) / (want(top) + want(below))))
      : left;
    place1(top, { x: text.x, y: text.y, w: text.w, h: hh });
    const py = text.y + hh + pad * 0.8;
    photoBox = { x: 0, y: py, w: W, h: ph };
    L.push(pic(0, py, W, ph, { locked: true }));
    const lower = {
      x: text.x,
      y: py + ph + pad * 0.8,
      w: text.w,
      h: Math.max(1, text.y + text.h - (py + ph + pad * 0.8)),
    };
    // 포스터·정사각은 사진 아래 칸이 넓고 낮아 한 단이면 글자가 작아지므로 두 단으로
    if (below.length > 1 && lower.w / lower.h > 1.25) {
      const g = pad * 0.8;
      const cw = (lower.w - g) / 2;
      const hs = below.map((b) => piece(b, 0, 0, cw, 1).h + GAP);
      const all = hs.reduce((a, b) => a + b, 0);
      let cut = 1;
      for (let i = 1, acc = 0, best = Infinity; i < below.length; i++) {
        acc += hs[i - 1];
        if (Math.abs(all - acc * 2) < best) {
          best = Math.abs(all - acc * 2);
          cut = i;
        }
      }
      place1(below.slice(0, cut), { ...lower, w: cw });
      place1(below.slice(cut), { ...lower, x: lower.x + cw + g, w: cw });
    } else place1(below, lower);
  } else if (twoCols) {
    const g = pad * 0.8;
    const aw = (text.w - g) * 0.46;
    place1(head, { x: text.x, y: text.y, w: aw, h: text.h });
    place1(rest, { x: text.x + aw + g, y: text.y, w: text.w - aw - g, h: text.h });
  } else place1(flow, text);

  // ── 누끼(글과 겹쳐 앞에) · 띄운 혜택 배지 · 아래 전화 띠 ──
  if (place === "cutout" && photoBox && cutout) {
    const CUT = 9 / 16;
    const ch = Math.min(photoBox.h, photoBox.w / CUT);
    const cw = ch * CUT;
    L.push({
      id: "photo",
      kind: "image",
      src: cutout,
      x: r(photoBox.x + (photoBox.w - cw) / 2),
      y: r(photoBox.y + photoBox.h - ch),
      width: r(cw),
      height: r(ch),
    });
  }
  if (floatBadge && photoBox && num) {
    const d = Math.min(photoBox.w * 0.36, 280 * u);
    L.push(
      ...badge(
        size,
        { x: photoBox.x + photoBox.w - d - pad * 0.4, y: photoBox.y + pad * 0.4, w: d },
        num.big,
        num.small,
        col,
      ).layers,
    );
  }
  // 띠는 비워 둔 자리(bandH) 높이에 꼭 맞춰 그린다 (예전엔 띠가 더 커서 화면 아래로 잘림, 2026-11-17)
  if (bandOn)
    L.push(
      ...phoneBand(
        size,
        bottom,
        c.address ?? "",
        c.phone || c.name || "",
        c.phone ? (c.name ?? "") : "",
        { ...col, accent: deepen(accent) },
        bandH,
      ).layers,
    );

  // parts.ts 가 붙인 이름(시각이 들어감)을 다시 그려도 같은 이름으로
  const groups = new Map<string, string>();
  const layers = L.map((l, i) => {
    const g = l.group
      ? (groups.get(l.group) ?? groups.set(l.group, `fr-g${groups.size}`).get(l.group)!)
      : undefined;
    const keep = l.id === "bg" || l.id === "photo" || l.id.startsWith("fr-");
    return { ...l, id: keep ? l.id : `fr-p${i}`, ...(g ? { group: g } : {}) } as Layer;
  });
  // 같은 이름이 둘이면 뒤에 번호
  const ids = new Map<string, number>();
  return {
    background: plan.bg,
    layers: layers.map((l) => {
      const n = ids.get(l.id) ?? 0;
      ids.set(l.id, n + 1);
      return n ? ({ ...l, id: `${l.id}-${n}` } as Layer) : l;
    }),
  };
}
