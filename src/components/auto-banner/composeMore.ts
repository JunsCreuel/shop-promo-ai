import type {
  BannerSize,
  FontKey,
  Layer,
  PathLayer,
  ShapeLayer,
  TextLayer,
} from "../banner-editor/templates";
import type { Content } from "./copy";
import type { StylePreset } from "./presets";
import { bgLayer, fitFont, photoLayer, textHeight, textWidth } from "./compose";

/**
 * 트렌디 스타일 6·7번째 (2026-10-24): 말랑 파스텔(soft) · 클리닉 클린(clinic).
 * compose.ts composeTrend 가 layout 으로 나눠 부른다. 좌표는 실제 픽셀, u = 짧은 변 1080 기준 배율.
 */

type Box = { x: number; y: number; w: number; h: number };
type Align = TextLayer["align"];
type Out = { background: string; layers: Layer[] };

/** 정보 칸 공통: at(k) 로 그려 보고 칸 높이에 맞춰 k 를 정한 뒤 가운데로 */
function fitInto(
  L: Layer[],
  box: Box,
  at: (k: number, withSub: boolean) => { out: Layer[]; h: number },
  hasSub: boolean,
) {
  let withSub = hasSub;
  let base = at(1, withSub);
  if (!base.out.length || box.h <= 0) return;
  if (withSub && box.h / base.h < 0.8) {
    withSub = false;
    base = at(1, withSub);
  }
  const k = Math.max(0.45, Math.min(1.7, (box.h * 0.92) / Math.max(1, base.h)));
  const fin = at(k, withSub);
  const shift = Math.max(0, (box.h - fin.h) / 2);
  for (const l of fin.out) L.push({ ...l, y: Math.round(l.y + shift) } as Layer);
}

// ───────────────────────── 말랑 파스텔 ─────────────────────────

/**
 * 말랑 파스텔: 복숭아→라벤더 그라데이션 + 흰 말랑 덩어리 + 둥근 굵은 제목(주아) + 흰 테두리 둥근 사진
 * + 흰 알약 태그·흰 가격 카드 + 분홍 혜택 알약 + 하트·반짝이 스티커. 디저트·카페·키즈·네일·반려동물에 어울림.
 */
export function composeSoft(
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
  const r = Math.round;
  const white = "#ffffff";
  const yellow = "#ffd36e";
  const L: Layer[] = [bgLayer(W, H, { from: sc.bg, to: "#e6e1ff", dir: "diagonal" })];
  const titleFont = style.titleFont;
  const bodyFont = style.bodyFont;
  const lines = c.title.split("\n").filter(Boolean);
  const text = (
    id: string,
    t: string,
    x: number,
    y: number,
    w: number,
    fs: number,
    fill: string,
    align: Align = "center",
    weight: TextLayer["fontWeight"] = "700",
    font: FontKey = bodyFont,
    extra: Partial<TextLayer> = {},
  ): TextLayer => ({
    id,
    kind: "text",
    text: t,
    x: r(x),
    y: r(y),
    width: r(w),
    fontSize: r(fs),
    fontWeight:
      font === "suit" || font === "gothic" || font === "wanted" || font === "sans" ? weight : "400",
    font,
    fill,
    align,
    lineHeight: 1.2,
    ...extra,
  });
  const icon = (
    id: string,
    shape: PathLayer["shape"],
    x: number,
    y: number,
    s: number,
    fill: string,
    rotation = 0,
    extra: Partial<PathLayer> = {},
  ) =>
    L.push({
      id,
      kind: "path",
      shape,
      x: r(x),
      y: r(y),
      width: r(s),
      height: r(s),
      fill,
      rotation,
      ...extra,
    });
  const soft = { color: "rgba(120,80,140,0.18)", blur: r(30 * u), y: r(10 * u) };

  // 배경 말랑 덩어리 (반투명 흰색) — 움직이지 않게 잠금
  icon("blob-a", "blob", -W * 0.18, -H * 0.06, Math.max(W, H) * 0.42, white, 0, {
    opacity: 0.5,
    locked: true,
  });
  icon("blob-b", "blob", W * 0.7, H * 0.78, Math.max(W, H) * 0.36, white, 40, {
    opacity: 0.45,
    locked: true,
  });

  /** 맨 위: 흰 알약 머리글 + 가게 이름 */
  const header = (x: number, y: number, w: number, align: Align, fs: number) => {
    let h = 0;
    const label = c.label || "";
    if (label) {
      const pw = textWidth(label, fs * 0.7, fs * 0.08) + fs * 1.8;
      const ph = fs * 1.5;
      const px = align === "center" ? x + (w - pw) / 2 : x;
      L.push({
        id: "label-bg",
        kind: "rect",
        x: r(px),
        y: r(y),
        width: r(pw),
        height: r(ph),
        fill: white,
        cornerRadius: r(ph / 2),
        shadow: soft,
      });
      L.push(
        text(
          "label",
          label,
          px,
          y + (ph - fs * 0.7 * 1.2) / 2,
          pw,
          fs * 0.7,
          sc.accent,
          "center",
          "800",
          bodyFont,
          { letterSpacing: r(fs * 0.08) },
        ),
      );
      h += ph + fs * 0.45;
    }
    if (c.name) {
      L.push(text("brand", c.name, x, y + h, w, fs * 0.85, sc.sub, align, "700"));
      h += fs * 0.85 * 1.2;
    }
    return h;
  };
  /** 둥근 굵은 제목 (둘째 줄 분홍) */
  const headline = (box: Box, align: Align) => {
    const lh = 1.1;
    const fs = Math.min(fitFont(lines.join("\n"), box.w, 230 * u), box.h / (lines.length * lh));
    lines.forEach((ln, i) => {
      const f = Math.min(fs, fitFont(ln, box.w, 400 * u));
      L.push(
        text(
          `title-${i}`,
          ln,
          box.x,
          box.y + i * fs * lh,
          box.w,
          f,
          lines.length > 1 && i === 1 ? sc.accent : sc.ink,
          align,
          "700",
          titleFont,
          { lineHeight: lh },
        ),
      );
    });
    return lines.length * fs * lh;
  };
  /** 흰 테두리 둥근 사진 (누끼면 틀 없이 주인공만, 뒤에 판을 깔지 않는다) + 스티커 */
  const photo = (x: number, y: number, w: number, h: number) => {
    if (cutout) {
      const CUT = 9 / 16;
      const ch = Math.min(h * 1.08, (w * 1.15) / CUT);
      const cw = ch * CUT;
      L.push({
        id: "photo",
        kind: "image",
        src: cutout,
        x: r(x + (w - cw) / 2),
        y: r(y + h - ch),
        width: r(cw),
        height: r(ch),
      });
    } else {
      const rad = Math.min(w, h) * 0.16;
      L.push(
        photoLayer(image, x, y, w, h, {
          cornerRadius: r(rad),
          stroke: white,
          strokeWidth: r(14 * u),
          shadow: soft,
        }),
      );
    }
    const s = Math.min(w, h) * 0.2;
    icon("sticker-heart", "heart", x + w - s * 0.7, y - s * 0.35, s, sc.accent, 12);
    icon("sticker-spark", "sparkle", x - s * 0.35, y + h - s * 0.9, s * 0.8, yellow, 0);
  };
  /** 정보: 부제 · 흰 알약 장점 · 흰 가격 카드(2열) · 분홍 혜택 알약 · 기간 알약 */
  const info = (box: Box, align: Align) => {
    const chips = (c.points ?? []).slice(0, 4);
    const menus = (c.menus ?? []).slice(0, 6);
    fitInto(
      L,
      box,
      (k, withSub) => {
        const out: Layer[] = [];
        let yy = 0;
        const gap = 34 * u * k;
        if (c.sub && withSub) {
          const fs = 36 * u * k;
          out.push(
            text("sub", c.sub, box.x, box.y, box.w, fs, sc.sub, align, "600", bodyFont, {
              lineHeight: 1.4,
            }),
          );
          yy += textHeight(c.sub, fs, box.w, 1.4) + gap;
        }
        if (chips.length) {
          const fs = 30 * u * k;
          const ph = fs * 2;
          const gx = fs * 0.5;
          const rows: { t: string; w: number }[][] = [[]];
          let rowW = 0;
          for (const t of chips) {
            const w = Math.min(box.w, textWidth(t, fs) + fs * 1.6);
            if (rowW && rowW + gx + w > box.w) {
              rows.push([]);
              rowW = 0;
            }
            rows[rows.length - 1].push({ t, w });
            rowW += (rowW ? gx : 0) + w;
          }
          rows.forEach((row, ri) => {
            const total = row.reduce((n, it, i) => n + it.w + (i ? gx : 0), 0);
            let x = align === "center" ? box.x + (box.w - total) / 2 : box.x;
            for (const [i, it] of row.entries()) {
              const y = box.y + yy + ri * (ph + gx);
              out.push({
                id: `chip-${ri}-${i}-bg`,
                kind: "rect",
                x: r(x),
                y: r(y),
                width: r(it.w),
                height: r(ph),
                fill: white,
                cornerRadius: r(ph / 2),
              });
              out.push(
                text(
                  `chip-${ri}-${i}`,
                  it.t,
                  x,
                  y + (ph - fs * 1.2) / 2,
                  it.w,
                  fs,
                  sc.ink,
                  "center",
                  "700",
                ),
              );
              x += it.w + gx;
            }
          });
          yy += rows.length * ph + (rows.length - 1) * gx + gap;
        }
        if (menus.length) {
          const cols = menus.length === 1 ? 1 : 2;
          const gx = 20 * u * k;
          const cw = (box.w - gx * (cols - 1)) / cols;
          const fsN = 28 * u * k;
          const fsP = 46 * u * k;
          const ch = fsN * 1.3 + fsP * 1.2 + 44 * u * k;
          menus.forEach((mn, i) => {
            const x = box.x + (i % cols) * (cw + gx);
            const y = box.y + yy + Math.floor(i / cols) * (ch + gx);
            out.push({
              id: `menu-${i}-bg`,
              kind: "rect",
              x: r(x),
              y: r(y),
              width: r(cw),
              height: r(ch),
              fill: white,
              cornerRadius: r(28 * u * k),
            } as ShapeLayer);
            out.push(
              text(
                `menu-${i}-n`,
                mn.name,
                x,
                y + 22 * u * k,
                cw,
                Math.min(fsN, fitFont(mn.name, cw * 0.9, fsN)),
                sc.sub,
                "center",
                "700",
              ),
            );
            out.push(
              text(
                `menu-${i}-p`,
                mn.price,
                x,
                y + 22 * u * k + fsN * 1.3,
                cw,
                Math.min(fsP, fitFont(mn.price, cw * 0.9, fsP)),
                sc.accent,
                "center",
                "700",
                titleFont,
              ),
            );
          });
          const rows = Math.ceil(menus.length / cols);
          yy += rows * ch + (rows - 1) * gx + gap;
        }
        if (c.offer) {
          const fs = 42 * u * k;
          const pw = Math.min(box.w, textWidth(c.offer, fs) + fs * 2.6);
          const ph = fs * 2.1;
          const x = align === "center" ? box.x + (box.w - pw) / 2 : box.x;
          out.push({
            id: "offer-bg",
            kind: "rect",
            x: r(x),
            y: r(box.y + yy),
            width: r(pw),
            height: r(ph),
            fill: sc.accent,
            cornerRadius: r(ph / 2),
            shadow: soft,
          } as ShapeLayer);
          out.push(
            text(
              "offer",
              c.offer,
              x,
              box.y + yy + (ph - fs * 1.2) / 2,
              pw,
              Math.min(fs, fitFont(c.offer, pw - fs * 1.4, fs)),
              sc.onAccent,
              "center",
              "700",
              titleFont,
            ),
          );
          yy += ph + gap;
        }
        if (c.period) {
          const fs = 28 * u * k;
          const pw = Math.min(box.w, textWidth(c.period, fs) + fs * 2);
          const ph = fs * 1.9;
          const x = align === "center" ? box.x + (box.w - pw) / 2 : box.x;
          out.push({
            id: "period-bg",
            kind: "rect",
            x: r(x),
            y: r(box.y + yy),
            width: r(pw),
            height: r(ph),
            fill: "rgba(255,255,255,0.6)",
            cornerRadius: r(ph / 2),
          } as ShapeLayer);
          out.push(
            text(
              "period",
              c.period,
              x,
              box.y + yy + (ph - fs * 1.2) / 2,
              pw,
              fs,
              sc.ink,
              "center",
              "700",
            ),
          );
          yy += ph;
        } else yy -= gap;
        return { out, h: Math.max(0, yy) };
      },
      Boolean(c.sub),
    );
  };
  const footer = (box: Box, align: Align) => {
    const phone = c.phone ?? "";
    const fsA = c.address ? 28 * u : 0;
    const fsP = phone
      ? Math.max(20 * u, Math.min(fitFont(phone, box.w * 0.8, 80 * u), (box.h - fsA * 1.3) / 1.2))
      : 0;
    let y = box.y + Math.max(0, (box.h - fsP * 1.2 - fsA * 1.3) / 2);
    if (phone) {
      L.push(text("phone", phone, box.x, y, box.w, fsP, sc.ink, align, "700", titleFont));
      y += fsP * 1.2;
    }
    if (c.address)
      L.push(text("address", c.address, box.x, y + 4 * u, box.w, fsA, sc.sub, align, "600"));
  };

  const pad = Math.min(W, H) * 0.08;
  if (land) {
    const leftW = W * 0.36 - pad;
    let y = H * 0.12;
    y += header(pad, y, leftW, "left", 40 * u) + 24 * u;
    const th = headline({ x: pad, y, w: leftW, h: H * 0.42 }, "left");
    const fy = Math.max(y + th + 40 * u, H * 0.68);
    footer({ x: pad, y: fy, w: leftW, h: H * 0.9 - fy }, "left");
    const bx = W * 0.4;
    const bw = W * 0.32;
    info({ x: bx, y: H * 0.1, w: bw, h: H * 0.8 }, "center");
    const pw = Math.min(W - pad - (bx + bw + W * 0.04), H * 0.66);
    photo(W - pad - pw, H * 0.14, pw, H * 0.72);
    return { background: sc.bg, layers: L };
  }

  const cw = W - pad * 2;
  let y = pad;
  y += header(pad, y, cw, "center", 44 * u) + 30 * u;
  const titleH = H * (tall ? 0.15 : square ? 0.16 : 0.18);
  y += headline({ x: pad, y, w: cw, h: titleH }, "center") + 46 * u;
  const footerH = H * (tall ? 0.07 : 0.1);
  const footY = H - pad - footerH;
  const rest = footY - y - 36 * u;
  if (tall) {
    // 세로(X배너): 사진 → 정보 → 전화
    const pw = Math.min(cw * 0.86, rest * 0.42);
    const ph = pw * 1.05;
    photo((W - pw) / 2, y + 20 * u, pw, ph);
    y += ph + 80 * u;
    info({ x: pad, y, w: cw, h: footY - y - 30 * u }, "center");
  } else {
    // 포스터·SNS: 왼쪽 정보 | 오른쪽 사진
    const pw = cw * (square ? 0.36 : 0.38);
    const ph = cutout ? rest - 30 * u : Math.min(rest - 30 * u, pw * 1.3);
    photo(pad + cw - pw, y + 20 * u + (rest - 20 * u - ph) / 2, pw, ph);
    info({ x: pad, y, w: cw - pw - cw * 0.05, h: rest }, "center");
  }
  footer({ x: pad, y: footY, w: cw, h: footerH }, "center");
  return { background: sc.bg, layers: L };
}

// ───────────────────────── 클리닉 클린 ─────────────────────────

/**
 * 클리닉 클린: 흰·하늘빛 바탕 + 남색 고딕 제목(둘째 줄 청록) + 얇은 선 + 모서리 살짝 둥근 사진
 * + 체크 목록 장점 + 표 같은 가격 목록 + 청록 혜택 띠 + 맨 아래 남색 띠(전화). 피부과 느낌의 관리샵·치과·한의원·학원·헬스.
 */
export function composeClinic(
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
  const r = Math.round;
  const navy = sc.ink;
  const line = "rgba(19,41,75,0.14)";
  const tint = "rgba(20,163,160,0.10)";
  const L: Layer[] = [bgLayer(W, H, { from: "#ffffff", to: sc.bg, dir: "vertical" })];
  const titleFont = style.titleFont;
  const bodyFont = style.bodyFont;
  const lines = c.title.split("\n").filter(Boolean);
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
  ): TextLayer => ({
    id,
    kind: "text",
    text: t,
    x: r(x),
    y: r(y),
    width: r(w),
    fontSize: r(fs),
    fontWeight: weight,
    font,
    fill,
    align,
    lineHeight: 1.25,
    ...extra,
  });
  const rule = (id: string, x: number, y: number, w: number, fill = line, t = 2) =>
    L.push({
      id,
      kind: "rect",
      x: r(x),
      y: r(y),
      width: r(w),
      height: Math.max(1, r(t * u)),
      fill,
    });

  /** 맨 위: 청록 네모 + 영문 머리글(자간 넓게) + 가게 이름, 아래 가는 선 */
  const header = (x: number, y: number, w: number, fs: number) => {
    const s = fs * 0.55;
    L.push({
      id: "label-dot",
      kind: "rect",
      x: r(x),
      y: r(y + fs * 0.12),
      width: r(s),
      height: r(s),
      fill: sc.accent,
      cornerRadius: r(s * 0.2),
    });
    const label = (c.label || "").toUpperCase();
    if (label)
      L.push(
        text(
          "label",
          label,
          x + s * 1.8,
          y,
          w * 0.6,
          fs * 0.62,
          sc.accent,
          "left",
          "700",
          "gothic",
          { letterSpacing: r(fs * 0.22) },
        ),
      );
    if (c.name)
      L.push(
        text("brand", c.name, x + w * 0.4, y - fs * 0.08, w * 0.6, fs * 0.8, navy, "right", "700"),
      );
    rule("head-rule", x, y + fs * 1.3, w);
    return fs * 1.3 + 2 * u;
  };
  const headline = (box: Box, align: Align) => {
    const lh = 1.15;
    const fs = Math.min(fitFont(lines.join("\n"), box.w, 190 * u), box.h / (lines.length * lh));
    lines.forEach((ln, i) => {
      const f = Math.min(fs, fitFont(ln, box.w, 400 * u));
      L.push(
        text(
          `title-${i}`,
          ln,
          box.x,
          box.y + i * fs * lh,
          box.w,
          f,
          lines.length > 1 && i === 1 ? sc.accent : navy,
          align,
          "800",
          titleFont,
          { lineHeight: lh, letterSpacing: r(-f * 0.02) },
        ),
      );
    });
    return lines.length * fs * lh;
  };
  const photo = (x: number, y: number, w: number, h: number) => {
    if (cutout) {
      // 누끼: 연한 청록 판 위가 아니라 바탕 위에 바로 (뒤에 판을 깔지 않는다)
      const CUT = 9 / 16;
      const ch = Math.min(h * 1.05, (w * 1.15) / CUT);
      const cw = ch * CUT;
      L.push({
        id: "photo",
        kind: "image",
        src: cutout,
        x: r(x + (w - cw) / 2),
        y: r(y + h - ch),
        width: r(cw),
        height: r(ch),
      });
      return;
    }
    L.push(photoLayer(image, x, y, w, h, { cornerRadius: r(24 * u) }));
  };
  /** 정보: 부제 · 체크 목록 · 표 같은 가격 · 청록 혜택 띠 · 기간 */
  const info = (box: Box) => {
    const chips = (c.points ?? []).slice(0, 4);
    const menus = (c.menus ?? []).slice(0, 6);
    fitInto(
      L,
      box,
      (k, withSub) => {
        const out: Layer[] = [];
        let yy = 0;
        const gap = 36 * u * k;
        const R = (
          id: string,
          x: number,
          y: number,
          w: number,
          h: number,
          fill: string,
          extra: Partial<ShapeLayer> = {},
        ) =>
          out.push({
            id,
            kind: "rect",
            x: r(x),
            y: r(y),
            width: r(w),
            height: Math.max(1, r(h)),
            fill,
            ...extra,
          } as Layer);
        if (c.sub && withSub) {
          const fs = 34 * u * k;
          out.push(
            text("sub", c.sub, box.x, box.y, box.w, fs, sc.sub, "left", "400", bodyFont, {
              lineHeight: 1.45,
            }),
          );
          yy += textHeight(c.sub, fs, box.w, 1.45) + gap;
        }
        if (chips.length) {
          const fs = 32 * u * k;
          const rowH = fs * 2;
          chips.forEach((t, i) => {
            const y = box.y + yy + i * rowH;
            const s = fs * 1.05;
            out.push({
              id: `chip-${i}-ring`,
              kind: "ellipse",
              x: r(box.x),
              y: r(y + (rowH - s) / 2),
              width: r(s),
              height: r(s),
              fill: tint,
            } as ShapeLayer);
            out.push({
              id: `chip-${i}-check`,
              kind: "path",
              shape: "check",
              x: r(box.x + s * 0.22),
              y: r(y + (rowH - s) / 2 + s * 0.22),
              width: r(s * 0.56),
              height: r(s * 0.56),
              fill: sc.accent,
              rotation: 0,
            } as PathLayer);
            out.push(
              text(
                `chip-${i}`,
                t,
                box.x + s * 1.5,
                y + (rowH - fs * 1.25) / 2,
                box.w - s * 1.5,
                Math.min(fs, fitFont(t, box.w - s * 1.6, fs)),
                navy,
                "left",
                "600",
              ),
            );
            if (i < chips.length - 1)
              R(`chip-${i}-line`, box.x, y + rowH, box.w, 1.5 * u * k, line);
          });
          yy += chips.length * rowH + gap;
        }
        if (menus.length) {
          const fsN = 32 * u * k;
          const fsP = 36 * u * k;
          const rowH = fsP * 2;
          R("menu-head", box.x, box.y + yy, box.w, 4 * u * k, navy);
          menus.forEach((mn, i) => {
            const y = box.y + yy + 4 * u * k + i * rowH;
            if (i % 2 === 0) R(`menu-${i}-bg`, box.x, y, box.w, rowH, tint);
            const pad = fsN * 0.6;
            out.push(
              text(
                `menu-${i}-n`,
                mn.name,
                box.x + pad,
                y + (rowH - fsN * 1.25) / 2,
                box.w * 0.6,
                Math.min(fsN, fitFont(mn.name, box.w * 0.56, fsN)),
                navy,
                "left",
                "500",
              ),
            );
            out.push(
              text(
                `menu-${i}-p`,
                mn.price,
                box.x + box.w * 0.4,
                y + (rowH - fsP * 1.25) / 2,
                box.w * 0.6 - pad,
                Math.min(fsP, fitFont(mn.price, box.w * 0.55, fsP)),
                navy,
                "right",
                "800",
                titleFont,
              ),
            );
          });
          R(
            "menu-foot",
            box.x,
            box.y + yy + 4 * u * k + menus.length * rowH,
            box.w,
            1.5 * u * k,
            line,
          );
          yy += 4 * u * k + menus.length * rowH + gap;
        }
        if (c.offer) {
          const fs = 40 * u * k;
          const ph = fs * 2.2;
          R("offer-bg", box.x, box.y + yy, box.w, ph, sc.accent, { cornerRadius: r(14 * u * k) });
          out.push(
            text(
              "offer",
              c.offer,
              box.x,
              box.y + yy + (ph - fs * 1.25) / 2,
              box.w,
              Math.min(fs, fitFont(c.offer, box.w * 0.9, fs)),
              sc.onAccent,
              "center",
              "800",
              titleFont,
            ),
          );
          yy += ph + gap;
        }
        if (c.period) {
          const fs = 28 * u * k;
          R("period-bar", box.x, box.y + yy + fs * 0.1, 5 * u * k, fs * 1.05, sc.accent);
          out.push(
            text(
              "period",
              c.period,
              box.x + fs * 0.7,
              box.y + yy,
              box.w - fs,
              fs,
              sc.sub,
              "left",
              "600",
            ),
          );
          yy += fs * 1.25;
        } else yy -= gap;
        return { out, h: Math.max(0, yy) };
      },
      Boolean(c.sub),
    );
  };
  /** 맨 아래 남색 띠: 전화(흰 굵은 글) + 주소 */
  const footerBand = (y: number, h: number) => {
    L.push({
      id: "foot-band",
      kind: "rect",
      x: 0,
      y: r(y),
      width: W,
      height: r(H - y),
      fill: navy,
      locked: true,
    });
    const phone = c.phone ?? "";
    const fsA = c.address ? Math.min(28 * u, h * 0.22) : 0;
    const fsP = phone
      ? Math.max(20 * u, Math.min(fitFont(phone, W * 0.6, 72 * u), (h - fsA * 1.4) / 1.4))
      : 0;
    let ty = y + Math.max(0, (h - fsP * 1.25 - fsA * 1.4) / 2);
    if (phone) {
      L.push(
        text("phone", phone, 0, ty, W, fsP, "#ffffff", "center", "800", titleFont, {
          letterSpacing: r(fsP * 0.03),
        }),
      );
      ty += fsP * 1.25;
    }
    if (c.address)
      L.push(
        text(
          "address",
          c.address,
          0,
          ty + 6 * u,
          W,
          fsA,
          "rgba(255,255,255,0.72)",
          "center",
          "400",
        ),
      );
  };

  const pad = Math.min(W, H) * 0.08;
  const bandH = H * (land ? 0.16 : tall ? 0.07 : 0.1);
  const bandY = H - bandH;
  if (land) {
    const leftW = W * 0.36 - pad;
    let y = H * 0.1;
    y += header(pad, y, leftW, 40 * u) + 40 * u;
    headline({ x: pad, y, w: leftW, h: bandY - y - H * 0.08 }, "left");
    const bx = W * 0.4;
    const bw = W * 0.3;
    info({ x: bx, y: H * 0.08, w: bw, h: bandY - H * 0.14 });
    const px = bx + bw + W * 0.04;
    photo(px, H * 0.08, W - pad - px, bandY - H * 0.14);
    footerBand(bandY, bandH);
    return { background: sc.bg, layers: L };
  }

  const cw = W - pad * 2;
  let y = pad * 0.9;
  y += header(pad, y, cw, 42 * u) + 44 * u;
  const titleH = H * (tall ? 0.14 : square ? 0.16 : 0.17);
  y += headline({ x: pad, y, w: cw, h: titleH }, "left") + 44 * u;
  const rest = bandY - pad * 0.7 - y;
  if (tall) {
    // 세로(X배너): 넓은 사진 → 정보
    const ph = Math.min(rest * 0.36, cw * 0.9);
    photo(pad, y, cw, ph);
    y += ph + 60 * u;
    info({ x: pad, y, w: cw, h: bandY - pad * 0.7 - y });
  } else {
    // 포스터·SNS: 왼쪽 정보 | 오른쪽 사진
    const pw = cw * (square ? 0.4 : 0.44);
    photo(pad + cw - pw, y, pw, rest);
    info({ x: pad, y, w: cw - pw - cw * 0.06, h: rest });
  }
  footerBand(bandY, bandH);
  return { background: sc.bg, layers: L };
}
