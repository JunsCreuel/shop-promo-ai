import type { FontKey, PathLayer } from "../../banner-editor/templates";
import {
  ORDINALS,
  isPriceItem,
  makeKit,
  pageNo,
  splitPrice,
  type CardTheme,
  type Kit,
  type ThemeInput,
  type ThemeOutput,
} from "../kit";
import { stickerText } from "../stickerText";

/**
 * 꿀팁 메모장: 모든 장에 같은 부드러운 사진 배경(크림색 막을 덮음) + 위에 스프링이 달린 메모지.
 *   표지   = 머리 알약 + 왼쪽 정렬 큰 제목(블랙한산스, 먹갈색, 마지막 줄 형광펜) + 부제 + 누끼(오른쪽 아래)
 *   내용   = 메모지 안 전구 아이콘 + 머리 라벨("꿀팁 첫 번째"), 제목, 줄 친 설명, 체크·가격·알약 항목
 *   마무리 = 같은 메모지에 가게 이름 크게 + 혜택 도장 + 전화·주소·기간
 * 메모지 크기·자리는 모든 장이 같고 글만 바뀐다 (시리즈로 보이게).
 */

const BASE = "#f4e8da";
const INK = "#4a3426";
const SUB = "#7a5f4c";
const ACCENT = "#c56a2c";
const SOFT = "#f7e3cd";
const TINT = "#f9f0e6";
const PAPER = "#fffdf8";
const RULE = "rgba(74,52,38,0.18)";
const MARK = "rgba(222,140,70,0.32)";
const CLEAR = "rgba(0,0,0,0)";
const cream = (a: number) => `rgba(250,243,234,${a})`;

const TITLE_FONT: FontKey = "heavy";

type Area = {
  x: number;
  y: number;
  w: number;
  bottom: number;
  px: number;
  pw: number;
  top: number;
};

/** 화면(Konva)처럼 띄어쓰기 단위로 줄을 바꿨을 때 줄 수 */
function countLines(
  k: Kit,
  t: string,
  fs: number,
  w: number,
  font: FontKey,
  weight: string,
  ls = 0,
) {
  const max = w * 0.97;
  return t.split("\n").reduce((n, para) => {
    let lines = 1;
    let cur = "";
    for (const word of para.split(" ")) {
      const next = cur ? `${cur} ${word}` : word;
      if (cur && k.widthOf(next, fs, font, weight, ls) > max) {
        lines++;
        cur = word;
      } else cur = next;
      // 낱말 하나가 폭보다 길면 글자 단위로 더 나뉜다
      const ww = k.widthOf(word, fs, font, weight, ls);
      if (ww > max) lines += Math.ceil(ww / max) - 1;
    }
    return n + lines;
  }, 0);
}

/** 큰 제목: 가장 긴 줄을 띄어쓰기에서 둘로 나눠 글자가 확실히 커지면 나눈다 (최대 maxLines 줄) */
function bigTitle(
  k: Kit,
  title: string,
  w: number,
  maxFs: number,
  maxH: number,
  lh: number,
  maxLines: number,
) {
  const size = (ls: string[]) =>
    Math.min(k.fit(ls.join("\n"), w, maxFs, TITLE_FONT, "400"), maxH / (ls.length * lh));
  let lines = title
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!lines.length) lines = [" "];
  let fs = size(lines);
  while (lines.length < maxLines) {
    const widths = lines.map((ln) => k.widthOf(ln, 100, TITLE_FONT, "400"));
    const wi = widths.indexOf(Math.max(...widths));
    const words = lines[wi].split(" ");
    if (words.length < 2) break;
    let best: string[] | null = null;
    let bestW = Infinity;
    for (let i = 1; i < words.length; i++) {
      // 한 글자 낱말이 줄 끝·줄 처음에 혼자 떨어지지 않게 (예: "고르는 / 법")
      if (words[i - 1].length < 2 || words[i].length < 2) continue;
      const a = words.slice(0, i).join(" ");
      const b = words.slice(i).join(" ");
      const m = Math.max(
        k.widthOf(a, 100, TITLE_FONT, "400"),
        k.widthOf(b, 100, TITLE_FONT, "400"),
      );
      if (m < bestW) {
        bestW = m;
        best = [a, b];
      }
    }
    if (!best) break;
    const cand = [...lines.slice(0, wi), ...best, ...lines.slice(wi + 1)];
    const f = size(cand);
    if (f < fs * 1.1) break;
    lines = cand;
    fs = f;
  }
  return { text: lines.join("\n"), lines, fs, h: lines.length * fs * lh };
}

/** 마지막 줄 아래쪽 반에 형광펜 (왼쪽 정렬 글) */
function marker(
  k: Kit,
  id: string,
  line: string,
  x: number,
  y: number,
  fs: number,
  lh: number,
  font: FontKey,
  weight = "400",
) {
  const w = k.widthOf(line, fs, font, weight);
  k.rect(id, x - fs * 0.06, y + (fs * lh) / 2 + fs * 0.04, w + fs * 0.12, fs * 0.36, MARK, {
    cornerRadius: k.r(fs * 0.08),
  });
}

/** 점선 한 줄 (높이 1 상자의 점선 테두리) */
function dashed(k: Kit, id: string, x: number, y: number, w: number) {
  const u = k.u;
  k.rect(id, x, y, w, 1, CLEAR, {
    stroke: RULE,
    strokeWidth: Math.max(1, k.r(2 * u)),
    dash: [k.r(9 * u), k.r(8 * u)],
    locked: true,
  });
}

/** 알약 라벨. 높이를 돌려준다 */
function pill(
  k: Kit,
  id: string,
  t: string,
  x: number,
  y: number,
  fs: number,
  fill: string,
  color: string,
) {
  const ls = fs * 0.08;
  const w = k.widthOf(t, fs, "sans", "700", ls) + fs * 1.9;
  const h = fs * 1.95;
  k.rect(`${id}-bg`, x, y, w, h, fill, { cornerRadius: k.r(h / 2) });
  k.text(id, t, x, y + (h - fs * 1.3) / 2, w, fs, color, {
    font: "sans",
    weight: "700",
    align: "center",
    letterSpacing: k.r(ls),
  });
  return h;
}

/** 배경: 세트 공통 사진 + 크림색 막 (없으면 따뜻한 크림 그라데이션) */
function backdrop(k: Kit, { bg, slide }: ThemeInput) {
  const { W, H } = k;
  k.background({ from: "#f9f1e7", to: "#ead6bf", dir: "vertical" });
  if (bg) {
    k.image("set-bg", bg, 0, 0, W, H, { locked: true, stretch: true });
    k.rect(
      "bg-veil",
      0,
      0,
      W,
      H,
      slide.kind === "cover" ? { from: cream(0.92), to: cream(0.28), dir: "diagonal" } : cream(0.5),
      { locked: true, stretch: true },
    );
  } else {
    // 사진이 없을 때: 은은한 빛 번짐
    k.ellipse("bg-glow", W * 0.38, -W * 0.34, W * 1.0, W * 1.0, "rgba(255,255,255,0.55)", {
      locked: true,
    });
    k.ellipse("bg-glow", -W * 0.32, H - W * 0.5, W * 0.85, W * 0.85, "rgba(197,106,44,0.08)", {
      locked: true,
    });
  }
}

/** 맨 아래 가게 이름 · 쪽 번호 (작게) */
function footer(k: Kit, { shop, index, total }: ThemeInput, sq: boolean) {
  const { W, H, u } = k;
  const pad = (sq ? 72 : 80) * u;
  const fs = 25 * u;
  const y = H - (sq ? 50 : 58) * u - (fs * 1.3) / 2;
  if (shop.name) {
    k.ellipse("foot-dot", pad, y + (fs * 1.3) / 2 - 5 * u, 10 * u, 10 * u, ACCENT);
    k.text("foot-name", shop.name, pad + 22 * u, y, (W - pad * 2) * 0.62, fs, SUB, {
      font: "gothic",
      weight: "700",
    });
  }
  k.text(
    "foot-page",
    pageNo(index, total),
    W - pad - (W - pad * 2) * 0.3,
    y,
    (W - pad * 2) * 0.3,
    fs,
    SUB,
    { font: "gothic", weight: "700", align: "right", letterSpacing: k.r(fs * 0.06) },
  );
}

/** 메모지 (뒤 한 장 + 앞 종이 + 위 스프링). 글 쓸 칸을 돌려준다. skip = 스프링을 빼는 가로 범위 (도장 자리) */
function memo(k: Kit, sq: boolean, skip?: [number, number]): Area {
  const { W, H, u } = k;
  const px = (sq ? 70 : 72) * u;
  const top = (sq ? 76 : 100) * u;
  const bottom = H - (sq ? 96 : 116) * u;
  const pw = W - px * 2;
  const ph = bottom - top;
  const rad = 30 * u;
  k.rect("memo-back", px + 10 * u, top + 12 * u, pw, ph, "#efe0cd", {
    cornerRadius: k.r(rad),
    rotation: 1.2,
    locked: true,
    shadow: { color: "rgba(74,52,38,0.12)", blur: k.r(24 * u), y: k.r(6 * u) },
  });
  k.rect("memo", px, top, pw, ph, PAPER, {
    cornerRadius: k.r(rad),
    locked: true,
    shadow: { color: "rgba(74,52,38,0.2)", blur: k.r(40 * u), y: k.r(14 * u) },
  });
  // 스프링: 종이 구멍 + 위로 솟은 고리
  const n = Math.max(6, Math.round(pw / (92 * u)));
  const step = (pw - 80 * u) / n;
  for (let i = 0; i < n; i++) {
    const cx = px + 40 * u + step * (i + 0.5);
    if (skip && cx > skip[0] && cx < skip[1]) continue;
    k.ellipse("ring-hole", cx - 11 * u, top + 26 * u, 22 * u, 22 * u, "rgba(74,52,38,0.22)", {
      locked: true,
    });
    k.rect(
      "ring",
      cx - 6 * u,
      top - 30 * u,
      12 * u,
      66 * u,
      { from: "#ece4da", to: "#a39282", dir: "horizontal" },
      { cornerRadius: k.r(6 * u), locked: true },
    );
  }
  const ip = (sq ? 56 : 64) * u;
  return {
    x: px + ip,
    y: top + (sq ? 70 : 80) * u,
    w: pw - ip * 2,
    bottom: bottom - ip * (sq ? 0.8 : 0.9),
    px,
    pw,
    top,
  };
}

/** 메모지 머리 줄: 동그란 아이콘 + 라벨 + 점선. 다음 글이 시작할 y 를 돌려준다 */
function header(k: Kit, a: Area, tag: string, shape: PathLayer["shape"], sq: boolean, maxW = a.w) {
  const u = k.u;
  const d = (sq ? 58 : 66) * u;
  const fs = (sq ? 33 : 36) * u;
  k.ellipse("tag-dot", a.x, a.y, d, d, SOFT);
  k.icon("tag-icon", shape, a.x + d * 0.2, a.y + d * 0.19, d * 0.6, ACCENT);
  const tw = maxW - d - 20 * u;
  k.text(
    "tag",
    tag,
    a.x + d + 20 * u,
    a.y + (d - fs * 1.3) / 2,
    tw,
    Math.min(fs, k.fit(tag, tw, fs, "sans", "700")),
    INK,
    { font: "sans", weight: "700" },
  );
  const y = a.y + d + 24 * u;
  dashed(k, "tag-rule", a.x, y, a.w);
  return y + 2 * u;
}

/** 글 칸(room)에 맞는 배율을 찾아 놓는다 (bias = 남는 높이 중 위에 둘 몫). 배율·끝 y 를 돌려준다 */
function place(
  run: (s: number, y: number | null) => number,
  top: number,
  room: number,
  max: number,
  bias: number,
) {
  let s = max;
  while (s > 0.56 && run(s, null) > room) s -= 0.02;
  const h = run(s, null);
  const y = top + Math.max(0, room - h) * bias;
  run(s, y);
  return { s, end: y + h };
}

// ───────────────────────── 표지 ─────────────────────────

function cover(k: Kit, input: ThemeInput, sq: boolean) {
  const { W, H, u } = k;
  const { slide, cutout } = input;
  const pad = (sq ? 76 : 84) * u;
  const cw = W - pad * 2;
  // 정사각형 + 누끼: 제목은 왼쪽, 주인공은 오른쪽
  const side = sq && Boolean(cutout);
  const tag = (input.label || slide.tag || input.shop.name || "").trim();
  const tagFs = (sq ? 28 : 31) * u;
  const tagH = tag ? tagFs * 1.95 : 0;
  const top = (sq ? 80 : 112) * u;
  const ty = top + (tag ? tagH + (sq ? 40 : 54) * u : 0);
  const tw = side ? cw * 0.64 : cw;
  const lh = 1.12;
  // 세로 + 누끼: 제목을 조금 낮게 잡아 주인공 자리를 넓힌다
  const t = bigTitle(
    k,
    slide.title,
    tw,
    (sq ? 166 : 196) * u,
    H * (sq ? 0.44 : cutout ? 0.32 : 0.42),
    lh,
    sq ? 3 : 4,
  );
  let y = ty + t.h + (sq ? 26 : 34) * u;
  const subFs = (sq ? 38 : 44) * u;
  const subW = side ? tw : cw * (cutout ? 0.6 : 0.8);
  const subLh = 1.4;
  const subH = slide.body
    ? countLines(k, slide.body, subFs, subW, "gothic", "600") * subFs * subLh
    : 0;
  const subY = y + 26 * u;
  if (slide.body) y = subY + subH;

  // 누끼: 글 뒤에 크게 (오른쪽 아래, 아래로 조금 잘림)
  if (cutout) {
    const ct = side ? H * 0.1 : Math.max(ty + t.h - 20 * u, H * 0.38);
    const ch = (H - ct) * 1.1;
    const cwid = (ch * 9) / 16;
    const cx = side ? W - cwid * 0.42 : W * 0.72;
    k.image("cutout", cutout, cx - cwid / 2, ct, cwid, ch, {
      shadow: { color: "rgba(74,52,38,0.18)", blur: k.r(30 * u), y: k.r(10 * u) },
    });
  }
  // 반짝이 스티커 두 개 (제목 오른쪽 위)
  const lastW = k.widthOf(t.lines[0], t.fs, TITLE_FONT, "400");
  const sx = Math.min(pad + lastW + t.fs * 0.12, W - pad - t.fs * 0.5);
  k.icon("spark", "sparkle", sx, ty - t.fs * 0.22, t.fs * 0.42, ACCENT, 8);
  k.icon("spark", "sparkle", sx + t.fs * 0.36, ty + t.fs * 0.2, t.fs * 0.22, "#e2a36d", -6);

  if (tag) pill(k, "label", tag, pad, top, tagFs, ACCENT, "#ffffff");
  marker(
    k,
    "title-mark",
    t.lines[t.lines.length - 1],
    pad,
    ty + (t.lines.length - 1) * t.fs * lh,
    t.fs,
    lh,
    TITLE_FONT,
  );
  k.text("title", t.text, pad, ty, tw + t.fs * 0.2, t.fs, INK, {
    font: TITLE_FONT,
    lineHeight: lh,
    shadow: { color: "rgba(255,255,255,0.9)", blur: 0, x: k.r(t.fs * 0.03), y: k.r(t.fs * 0.03) },
  });
  if (slide.body) {
    k.rect("sub-bar", pad, subY - 26 * u, 64 * u, 7 * u, ACCENT, { cornerRadius: k.r(3.5 * u) });
    k.text("sub", slide.body, pad, subY, subW, subFs, INK, {
      font: "gothic",
      weight: "600",
      lineHeight: subLh,
      shadow: { color: cream(0.95), blur: k.r(14 * u) },
    });
  }
  // 넘겨 보기 표시 (누끼가 없을 때 오른쪽 아래)
  if (!cutout) {
    const d = (sq ? 84 : 96) * u;
    const bx = W - pad - d;
    const by = H - (sq ? 96 : 116) * u - d;
    k.ellipse("next-bg", bx, by, d, d, ACCENT, {
      shadow: { color: "rgba(74,52,38,0.2)", blur: k.r(18 * u), y: k.r(6 * u) },
    });
    k.text("next", "→", bx, by + (d - d * 0.46 * 1.3) / 2, d, d * 0.46, "#ffffff", {
      font: "gothic",
      weight: "700",
      align: "center",
    });
  }
}

// ───────────────────────── 내용 ─────────────────────────

function content(k: Kit, input: ThemeInput, sq: boolean) {
  const u = k.u;
  const { slide, index, photo } = input;
  const a = memo(k, sq);
  const menus = slide.points.filter(isPriceItem);
  const rest = slide.points.filter((p) => !isPriceItem(p));
  const check = Boolean(slide.checklist);
  const tag =
    slide.tag?.trim() || (check ? "체크리스트" : `꿀팁 ${ORDINALS[index - 1] ?? ""}`.trim());
  const top =
    header(k, a, tag, check ? "check" : menus.length ? "star" : "bulb", sq) + (sq ? 34 : 44) * u;
  const x = a.x;
  const w = a.w;

  const run = (s: number, y0: number | null, withPhoto = 0) => {
    const draw = y0 !== null;
    let y = y0 ?? 0;
    if (withPhoto) {
      if (draw) k.image("photo", photo, x, y, w, withPhoto, { cornerRadius: k.r(22 * u) });
      y += withPhoto + 34 * u * s;
    }
    // 제목 (마지막 줄 형광펜)
    const tlh = 1.2;
    const t = bigTitle(k, slide.title, w, (sq ? 66 : 76) * u * s, Infinity, tlh, 3);
    if (draw) {
      marker(
        k,
        "title-mark",
        t.lines[t.lines.length - 1],
        x,
        y + (t.lines.length - 1) * t.fs * tlh,
        t.fs,
        tlh,
        TITLE_FONT,
      );
      k.text("title", t.text, x, y, w + t.fs * 0.2, t.fs, INK, {
        font: TITLE_FONT,
        lineHeight: tlh,
      });
    }
    y += t.h;
    // 설명 (줄 친 공책처럼)
    if (slide.body) {
      y += 24 * u * s;
      const fs = 37 * u * s;
      const lh = 1.7;
      const n = countLines(k, slide.body, fs, w, "gothic", "500");
      if (draw) {
        for (let i = 0; i < n; i++) dashed(k, "body-rule", x, y + (i + 1) * fs * lh - fs * 0.1, w);
        k.text("body", slide.body, x, y, w, fs, SUB, {
          font: "gothic",
          weight: "500",
          lineHeight: lh,
        });
      }
      y += n * fs * lh;
    }
    const items = check ? slide.points : rest;
    if (items.length || menus.length) y += (slide.body ? 30 : 34) * u * s;
    // 체크리스트: 체크 상자 + 글, 사이 점선
    if (check) {
      const fs = 37 * u * s;
      const bx = fs * 1.15;
      const gap = fs * 0.62;
      items.forEach((p, i) => {
        const tw = w - bx - gap;
        const n = countLines(k, p, fs, tw, "gothic", "700");
        const rh = Math.max(bx, n * fs * 1.35) + fs * 0.85;
        if (draw) {
          const by = y + (rh - bx) / 2;
          k.rect(`check-${i}-box`, x, by, bx, bx, "#ffffff", {
            stroke: INK,
            strokeWidth: k.r(3 * u),
            cornerRadius: k.r(bx * 0.22),
          });
          k.icon(`check-${i}-tick`, "check", x + bx * 0.12, by - bx * 0.16, bx * 0.98, ACCENT);
          k.text(`check-${i}`, p, x + bx + gap, y + (rh - n * fs * 1.35) / 2, tw, fs, INK, {
            font: "gothic",
            weight: "700",
            lineHeight: 1.35,
          });
          if (i < items.length - 1) dashed(k, `check-${i}-rule`, x, y + rh, w);
        }
        y += rh;
      });
      return y - (y0 ?? 0);
    }
    // 메뉴·가격: 이름 ··· 가격(강조색)
    menus.forEach((p, i) => {
      const { name, price } = splitPrice(p);
      const fsP = 46 * u * s;
      const pw = price ? k.widthOf(price, fsP, TITLE_FONT, "400") : 0;
      const room = w - pw - (price ? 70 * u * s : 0);
      const fsN = Math.min(38 * u * s, k.fit(name, room, 38 * u * s, "gothic", "700"));
      const rh = fsP * 1.85;
      if (draw) {
        const nw = k.widthOf(name, fsN, "gothic", "700");
        k.text(`menu-${i}-n`, name, x, y + (rh - fsN * 1.3) / 2, room, fsN, INK, {
          font: "gothic",
          weight: "700",
        });
        if (price) {
          k.text(
            `menu-${i}-p`,
            price,
            x + w - pw - fsP * 0.4,
            y + (rh - fsP * 1.3) / 2,
            pw + fsP * 0.4,
            fsP,
            ACCENT,
            { font: TITLE_FONT, align: "right" },
          );
          const lx = x + nw + 20 * u * s;
          const lw = x + w - pw - 20 * u * s - lx;
          if (lw > 20 * u) dashed(k, `menu-${i}-dots`, lx, y + rh / 2 + fsN * 0.2, lw);
        }
      }
      y += rh;
    });
    if (menus.length && rest.length) y += 18 * u * s;
    // 짧은 항목: 연한 알약 + 반짝이
    rest.forEach((p, i) => {
      const fs = 36 * u * s;
      const ip = fs * 0.85;
      const ic = fs * 0.78;
      const tw = w - ip * 2 - ic - fs * 0.5;
      const n = countLines(k, p, fs, tw, "gothic", "700");
      const ph = n * fs * 1.35 + fs * 0.95;
      if (draw) {
        k.rect(`point-${i}-bg`, x, y, w, ph, TINT, {
          cornerRadius: k.r(Math.min(ph / 2, fs * 1.1)),
        });
        k.icon(`point-${i}-icon`, "sparkle", x + ip, y + (ph - ic) / 2, ic, ACCENT);
        k.text(`point-${i}`, p, x + ip + ic + fs * 0.5, y + (ph - n * fs * 1.35) / 2, tw, fs, INK, {
          font: "gothic",
          weight: "700",
          lineHeight: 1.35,
        });
      }
      y += ph + (i < rest.length - 1 ? fs * 0.4 : 0);
    });
    return y - (y0 ?? 0);
  };

  const room = a.bottom - top;
  // 사진: 글이 덜 줄어들게 남는 높이에 맞춰 (칸의 24~42%)
  const ph = photo
    ? Math.max(room * 0.24, Math.min(room * (sq ? 0.36 : 0.42), room - run(1, null) - 34 * u))
    : 0;
  const { s, end } = place((s, y) => run(s, y, ph), top, room, 1.3, 0.16);
  // 남는 아래쪽은 공책 줄로 채운다
  const pitch = 37 * u * s * 1.7;
  for (let y = end + pitch; y < a.bottom + 10 * u; y += pitch) dashed(k, "paper-rule", x, y, w);
}

// ───────────────────────── 마무리 ─────────────────────────

function closing(k: Kit, input: ThemeInput, sq: boolean) {
  const { W, u } = k;
  const { slide, shop } = input;
  const benefit = shop.benefit.trim();
  const d = (sq ? 178 : 204) * u;
  const px = (sq ? 70 : 72) * u;
  const cx = W - px - d * 0.3;
  const a = memo(k, sq, benefit ? [cx - d * 0.62, cx + d * 0.62] : undefined);
  const top =
    header(k, a, slide.tag?.trim() || "예약·문의", "heart", sq, benefit ? a.w - d * 0.7 : a.w) +
    (sq ? 34 : 44) * u;
  const x = a.x;
  const w = a.w;
  // 제목에 가게 이름이 있으면 제목을 크게, 없으면 가게 이름을 크게 + 제목을 그 아래
  const flat = (t: string) => t.replace(/\s/g, "");
  const nameIn = !shop.name || flat(slide.title).includes(flat(shop.name));
  const big = nameIn ? slide.title : shop.name;
  const sub = nameIn ? "" : slide.title.replace(/\n/g, " ");
  const rows = [
    ["전화", shop.phone],
    ["주소", shop.address],
    ["기간", shop.period],
  ].filter(([, v]) => v.trim());

  const run = (s: number, y0: number | null) => {
    const draw = y0 !== null;
    let y = y0 ?? 0;
    const tlh = 1.18;
    const t = bigTitle(k, big, w, (sq ? 76 : 86) * u * s, Infinity, tlh, 3);
    if (draw) {
      marker(
        k,
        "title-mark",
        t.lines[t.lines.length - 1],
        x,
        y + (t.lines.length - 1) * t.fs * tlh,
        t.fs,
        tlh,
        TITLE_FONT,
      );
      k.text("title", t.text, x, y, w + t.fs * 0.2, t.fs, INK, {
        font: TITLE_FONT,
        lineHeight: tlh,
      });
    }
    y += t.h;
    if (sub) {
      y += 14 * u * s;
      const fs = 40 * u * s;
      const n = countLines(k, sub, fs, w, "sans", "700");
      if (draw)
        k.text("sub", sub, x, y, w, fs, ACCENT, { font: "sans", weight: "700", lineHeight: 1.35 });
      y += n * fs * 1.35;
    }
    if (slide.body) {
      y += 22 * u * s;
      const fs = 36 * u * s;
      const lh = 1.7;
      const n = countLines(k, slide.body, fs, w, "gothic", "500");
      if (draw) {
        for (let i = 0; i < n; i++) dashed(k, "body-rule", x, y + (i + 1) * fs * lh - fs * 0.1, w);
        k.text("body", slide.body, x, y, w, fs, SUB, {
          font: "gothic",
          weight: "500",
          lineHeight: lh,
        });
      }
      y += n * fs * lh;
    }
    if (rows.length) {
      // 연락처: 연한 상자 안에 줄마다 라벨(전화·기간) 또는 핀 아이콘 + 값
      y += 34 * u * s;
      const bp = 30 * u * s;
      const lf = 27 * u * s;
      const lw = lf * 3.3;
      const vx = x + bp + lw + 24 * u * s;
      const vw = x + w - bp - vx;
      const spec = rows.map(([key, v]) => {
        const font: FontKey = key === "주소" ? "gothic" : "sans";
        const weight = key === "주소" ? "600" : "700";
        const base = (key === "전화" ? 46 : key === "주소" ? 33 : 36) * u * s;
        const fs = key === "주소" ? base : Math.min(base, k.fit(v, vw, base, font, weight));
        const n = key === "주소" ? countLines(k, v, fs, vw, font, weight) : 1;
        const rh = Math.max(lf * 1.9, n * fs * 1.3) + 34 * u * s;
        return { key, v, font, weight, fs, n, rh };
      });
      const bh = spec.reduce((acc, r) => acc + r.rh, 0) + bp * 0.6;
      if (draw) {
        k.rect("info-bg", x, y, w, bh, TINT, { cornerRadius: k.r(24 * u) });
        let ry = y + bp * 0.3;
        spec.forEach((r, i) => {
          const cy = ry + r.rh / 2;
          if (r.key === "주소") {
            const ic = lf * 1.6;
            k.icon(`info-${i}-icon`, "pin", x + bp + (lw - ic) / 2, cy - ic / 2, ic, ACCENT);
          } else {
            k.rect(`info-${i}-chip`, x + bp, cy - lf * 0.95, lw, lf * 1.9, SOFT, {
              cornerRadius: k.r(lf * 0.95),
            });
            k.text(`info-${i}-l`, r.key, x + bp, cy - (lf * 1.3) / 2, lw, lf, ACCENT, {
              font: "sans",
              weight: "700",
              align: "center",
            });
          }
          k.text(`info-${i}`, r.v, vx, cy - (r.n * r.fs * 1.3) / 2, vw, r.fs, INK, {
            font: r.font,
            weight: r.weight as "600" | "700",
            lineHeight: 1.3,
          });
          if (i < spec.length - 1) dashed(k, `info-${i}-rule`, x + bp, ry + r.rh, w - bp * 2);
          ry += r.rh;
        });
      }
      y += bh;
    }
    return y - (y0 ?? 0);
  };
  place(run, top, a.bottom - top, 1.3, 0.4);

  // 혜택 도장: 메모지 오른쪽 위 모서리에 걸쳐 살짝 기울여
  if (benefit) {
    const cy = a.top + d * 0.3;
    k.ellipse("offer-bg", cx - d / 2, cy - d / 2, d, d, ACCENT, {
      shadow: { color: "rgba(74,52,38,0.25)", blur: k.r(20 * u), y: k.r(8 * u) },
    });
    const di = d * 0.86;
    k.ellipse("offer-ring", cx - di / 2, cy - di / 2, di, di, CLEAR, {
      stroke: "rgba(255,255,255,0.85)",
      strokeWidth: k.r(3 * u),
      dash: [k.r(8 * u), k.r(6 * u)],
    });
    // 도장에는 혜택의 핵심만 (P-006 2차: 전체를 넣어 안 읽힐 만큼 작았다)
    const label = stickerText(benefit);
    const words = label.split(" ");
    let two = label;
    if (words.length > 1 && label.length > 5) {
      let best = 1;
      let bestD = Infinity;
      for (let i = 1; i < words.length; i++) {
        const dd = Math.abs(words.slice(0, i).join(" ").length - words.slice(i).join(" ").length);
        if (dd < bestD) {
          bestD = dd;
          best = i;
        }
      }
      two = `${words.slice(0, best).join(" ")}\n${words.slice(best).join(" ")}`;
    }
    const n = two.split("\n").length;
    const fs = Math.min(d * 0.2, k.fit(two, d * 0.66, d * 0.2, "sans", "700"));
    const bw = d * 0.8;
    const bh = n * fs * 1.15;
    const rot = -8;
    const rad = (rot * Math.PI) / 180;
    // 가운데 (cx, cy) 를 기준으로 돌린 글 상자의 왼쪽 위
    const tx = cx - ((bw / 2) * Math.cos(rad) - (bh / 2) * Math.sin(rad));
    const ty = cy - ((bw / 2) * Math.sin(rad) + (bh / 2) * Math.cos(rad));
    k.text("offer", two, tx, ty, bw, fs, "#ffffff", {
      font: "sans",
      weight: "700",
      align: "center",
      lineHeight: 1.15,
      rotation: rot,
    });
  }
}

function compose(input: ThemeInput): ThemeOutput {
  const k = makeKit(input.size);
  const sq = k.H < k.W * 1.1;
  backdrop(k, input);
  if (input.slide.kind === "cover") cover(k, input, sq);
  else if (input.slide.kind === "content") content(k, input, sq);
  else closing(k, input, sq);
  footer(k, input, sq);
  return { background: BASE, layers: k.L };
}

export const THEME: CardTheme = {
  id: "card_note",
  name: "꿀팁 메모장",
  desc: "부드러운 사진 배경 위 메모지, 꿀팁·정보형",
  compose,
};
