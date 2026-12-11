import {
  ORDINALS,
  isPriceItem,
  makeKit,
  pageNo,
  splitPrice,
  type CardTheme,
  type Kit,
} from "../kit";
import { stickerText } from "../stickerText";

/**
 * 포토 엽서 (2026-10-23 사용자 레퍼런스: 해외 여행 준비물 체크리스트, 여름방학 여행지).
 * 모든 장에 같은 밝은 풍경 사진(없으면 하늘→모래 그라데이션)을 깔고,
 *   표지   = 비스듬한 손글씨 한 줄 + 테두리 굵은 큰 제목 + 부제 알약 + 스티커(별·하트·반짝이) + 누끼 스티커
 *   내용   = 하늘색 머리띠가 달린 흰 카드: 머리 라벨, 제목, 설명, 체크 상자 목록·가격 줄
 *   마무리 = 같은 카드에 가게 이름 + 혜택 별 터짐 + 전화·주소·기간
 */

const NAVY = "#183a5a";
const SKY = "#1f8fd6";
const YELLOW = "#ffd23f";
const CORAL = "#ff6b5a";
const SUB = "#46607a";
const PANEL = "rgba(255,255,255,0.97)";
const CLEAR = "rgba(0,0,0,0)";

/** 맨 뒤 풍경 사진 + 아래쪽 정보 글이 읽히도록 살짝 어둡게 */
function backdrop(k: Kit, bg: string | null) {
  const { W, H } = k;
  k.background({ from: "#9fdcf5", to: "#f6e3b4", dir: "vertical" });
  if (bg) k.image("set-bg", bg, 0, 0, W, H, { locked: true, stretch: true });
  k.rect(
    "bg-fade",
    0,
    H * 0.82,
    W,
    H * 0.18,
    { from: "rgba(10,30,50,0)", to: "rgba(10,30,50,0.32)", dir: "vertical" },
    { locked: true, stretch: true },
  );
}

/** 맨 아래: 가게 이름 · 쪽 번호 (사진 위에서도 읽히게 흰 글 + 그림자) */
function footer(k: Kit, name: string, index: number, total: number) {
  const { W, H, u } = k;
  const y = H - 70 * u;
  const sh = { color: "rgba(0,0,0,0.45)", blur: 8 * u, y: 2 * u };
  if (name)
    k.text("foot-name", name, 70 * u, y, W * 0.6, 30 * u, "#ffffff", { weight: "700", shadow: sh });
  k.text("foot-page", pageNo(index, total), W - 70 * u - 200 * u, y, 200 * u, 30 * u, "#ffffff", {
    weight: "600",
    align: "right",
    shadow: sh,
  });
}

/** 흰 카드 + 하늘색 머리띠(라벨). 카드 안 글 칸을 돌려준다 */
function panel(k: Kit, tag: string, top: number, bottom: number) {
  const { W, u } = k;
  const x = 64 * u;
  const w = W - x * 2;
  const r = 40 * u;
  const headH = 92 * u;
  k.rect("panel", x, top, w, bottom - top, PANEL, {
    cornerRadius: r,
    shadow: { color: "rgba(10,40,70,0.28)", blur: 30 * u, y: 12 * u },
  });
  k.rect("panel-head", x, top, w, headH, SKY, { cornerRadius: [r, r, 0, 0] });
  const fs = Math.min(40 * u, k.fit(tag, w - 220 * u, 40 * u, "bubble"));
  const tw = k.widthOf(tag, fs, "bubble", "400");
  k.text("tag", tag, x, top + (headH - fs * 1.25) / 2, w, fs, "#ffffff", {
    font: "bubble",
    align: "center",
    lineHeight: 1.25,
  });
  k.icon("tag-star-l", "star", W / 2 - tw / 2 - 58 * u, top + headH / 2 - 19 * u, 38 * u, YELLOW);
  k.icon("tag-star-r", "star", W / 2 + tw / 2 + 20 * u, top + headH / 2 - 19 * u, 38 * u, YELLOW);
  return { x: x + 52 * u, y: top + headH + 44 * u, w: w - 104 * u, bottom: bottom - 44 * u };
}

export const THEME: CardTheme = {
  id: "card_scene",
  name: "포토 엽서",
  desc: "밝은 풍경 사진 배경에 체크리스트 카드",
  compose: ({ slide, index, total, shop, label, size, bg, photo, cutout }) => {
    const k = makeKit(size);
    const { W, H, u } = k;
    const sq = H < W * 1.1;
    backdrop(k, bg);

    if (slide.kind === "cover") {
      const lines = slide.title
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      const lh = 1.12;
      const tw = W - 150 * u;
      const fs = Math.min(
        k.fit(lines.join("\n"), tw, (sq ? 150 : 170) * u, "bubble", "400"),
        (H * (sq ? 0.34 : 0.32)) / (lines.length * lh),
      );
      const titleH = lines.length * fs * lh;
      const note = slide.tag?.trim() || label || "꼭 챙겨 보세요";
      const fsNote = 46 * u;
      const fsSub = 38 * u;
      const subH = slide.body ? fsSub * 2.1 : 0;
      const cutH = cutout ? H * (sq ? 0.3 : 0.32) : 0;
      // 제목 묶음을 위쪽 2/3 안에서 가운데로
      const block = fsNote * 1.6 + titleH + (subH ? subH + 36 * u : 0);
      let y = Math.max(90 * u, (H - cutH - 90 * u - block) * 0.42);
      // 비스듬한 손글씨 한 줄 + 하트
      const nw = k.widthOf(note, fsNote, "bubble", "400");
      k.text("note", note, W / 2 - nw / 2 - 30 * u, y, nw + 60 * u, fsNote, CORAL, {
        font: "bubble",
        align: "center",
        rotation: -5,
        stroke: "#ffffff",
        strokeWidth: 10 * u,
      });
      k.icon("note-heart", "heart", W / 2 + nw / 2 + 30 * u, y - 18 * u, 46 * u, CORAL, 12);
      y += fsNote * 1.6;
      lines.forEach((ln, i) =>
        k.text(
          `title-${i}`,
          ln,
          75 * u,
          y + i * fs * lh,
          tw,
          Math.min(fs, k.fit(ln, tw, fs, "bubble", "400")),
          "#ffffff",
          {
            font: "bubble",
            align: "center",
            lineHeight: lh,
            stroke: NAVY,
            strokeWidth: Math.max(6, fs * 0.13),
            shadow: { color: "rgba(10,30,60,0.35)", blur: 14 * u, y: 8 * u },
          },
        ),
      );
      k.icon("spark-l", "sparkle", 70 * u, y - 40 * u, 70 * u, "#ffffff", 0);
      k.icon("star-r", "star", W - 160 * u, y + titleH - 40 * u, 96 * u, YELLOW, 14);
      y += titleH + 36 * u;
      if (slide.body) {
        const sw = Math.min(W - 160 * u, k.widthOf(slide.body, fsSub, "gothic", "700") + fsSub * 2);
        k.rect("sub-bg", (W - sw) / 2, y, sw, subH, "#ffffff", {
          cornerRadius: subH / 2,
          shadow: { color: "rgba(10,40,70,0.2)", blur: 12 * u, y: 4 * u },
        });
        k.text(
          "sub",
          slide.body,
          (W - sw) / 2,
          y + (subH - fsSub * 1.3) / 2,
          sw,
          Math.min(fsSub, k.fit(slide.body, sw - fsSub * 1.6, fsSub, "gothic", "700")),
          NAVY,
          { weight: "700", align: "center" },
        );
      }
      if (cutout) {
        const cw = (cutH * 9) / 16;
        k.image("cutout", cutout, W - cw - 50 * u, H - 100 * u - cutH, cw, cutH, {
          shadow: { color: "rgba(0,0,0,0.25)", blur: 18 * u, y: 8 * u },
        });
        k.icon(
          "spark-cut",
          "sparkle",
          W - cw - 90 * u,
          H - 100 * u - cutH + 30 * u,
          54 * u,
          "#ffffff",
        );
      }
      footer(k, shop.name, index, total);
      return { background: "#9fdcf5", layers: k.L };
    }

    const top = (sq ? 90 : 120) * u;
    const bottom = H - 120 * u;

    if (slide.kind === "cta") {
      const box = panel(k, slide.tag?.trim() || "예약·문의", top, bottom);
      let y = box.y;
      const lines = slide.title
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      const fs = Math.min(
        k.fit(lines.join("\n"), box.w * (shop.benefit ? 0.7 : 1), 92 * u, "gothic", "800"),
        (H * 0.18) / (lines.length * 1.18),
      );
      lines.forEach((ln, i) =>
        k.text(`title-${i}`, ln, box.x, y + i * fs * 1.18, box.w, fs, i === 1 ? SKY : NAVY, {
          weight: "800",
          lineHeight: 1.18,
        }),
      );
      if (shop.benefit) {
        const d = 230 * u;
        const cx = box.x + box.w - d * 0.42;
        const cy = y + d * 0.32;
        k.icon("burst", "burst", cx - d / 2, cy - d / 2, d, YELLOW, 0);
        // 스티커에는 혜택의 핵심만 (P-006 2차: 전체를 넣어 안 읽힐 만큼 작았다)
        const label = stickerText(shop.benefit);
        const two = label.length > 6 ? label.replace(/^(.{2,8}?)\s/, "$1\n") : label;
        const n = two.split("\n").length;
        const bf = k.fit(two, d * 0.6, d * 0.19, "bubble", "400");
        k.text("benefit", two, cx - d * 0.36, cy - (n * bf * 1.1) / 2, d * 0.72, bf, NAVY, {
          font: "bubble",
          align: "center",
          lineHeight: 1.1,
        });
      }
      y += Math.max(lines.length * fs * 1.18, shop.benefit ? 200 * u : 0) + 30 * u;
      if (slide.body) {
        const fb = 38 * u;
        k.text("body", slide.body, box.x, y, box.w, fb, SUB, { weight: "500", lineHeight: 1.5 });
        y += k.heightOf(slide.body, fb, box.w, 1.5, "gothic", "500") + 30 * u;
      }
      const rows = [
        ["전화", shop.phone],
        ["주소", shop.address],
        ["기간", shop.period],
      ].filter(([, v]) => v);
      const rowH = Math.min(130 * u, (box.bottom - y) / Math.max(1, rows.length));
      rows.forEach(([t, v], i) => {
        const ry = y + i * rowH;
        if (i > 0)
          k.rect(`info-${i}-line`, box.x, ry, box.w, 2 * u, "rgba(24,58,90,0.12)", {
            dash: [8 * u, 8 * u],
          });
        const lf = 30 * u;
        const lw = lf * 3.2;
        if (t === "주소")
          k.icon(
            `info-${i}-pin`,
            "pin",
            box.x + lw / 2 - 20 * u,
            ry + (rowH - 44 * u) / 2,
            40 * u,
            CORAL,
            0,
            44 * u,
          );
        else {
          k.rect(`info-${i}-chip`, box.x, ry + (rowH - lf * 1.9) / 2, lw, lf * 1.9, SKY, {
            cornerRadius: lf,
          });
          k.text(`info-${i}-label`, t, box.x, ry + (rowH - lf * 1.25) / 2, lw, lf, "#ffffff", {
            weight: "700",
            align: "center",
          });
        }
        const big = t === "전화";
        const vw = box.w - lw - 30 * u;
        const fv = big
          ? Math.min(64 * u, k.fit(v, vw, 64 * u, "gothic", "800"))
          : Math.min(38 * u, k.fit(v, vw * 1.8, 38 * u, "gothic", "600"));
        k.text(`info-${i}`, v, box.x + lw + 30 * u, ry + (rowH - fv * 1.3) / 2, vw, fv, NAVY, {
          weight: big ? "800" : "600",
        });
      });
      footer(k, shop.name, index, total);
      return { background: "#9fdcf5", layers: k.L };
    }

    // 내용 장
    const prices = slide.points.filter(isPriceItem).slice(0, 6);
    const items = slide.points.filter((p) => !isPriceItem(p)).slice(0, 5);
    const tag =
      slide.tag?.trim() ||
      (slide.checklist
        ? "체크리스트"
        : prices.length
          ? "메뉴·가격"
          : `${ORDINALS[Math.max(0, index - 1)] ?? ""} 이야기`);
    const box = panel(k, tag, top, bottom);
    const avail = box.bottom - box.y;
    const titleLines = slide.title
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    /** 카드 안 글을 그린다 (dry = 높이만 잰다) */
    const draw = (s: number, dry: boolean) => {
      let y = box.y;
      const fsT = Math.min(
        k.fit(titleLines.join("\n"), box.w, 84 * u * s, "gothic", "800"),
        84 * u * s,
      );
      titleLines.forEach((ln, i) => {
        if (!dry)
          k.text(
            `title-${i}`,
            ln,
            box.x,
            y + i * fsT * 1.18,
            box.w,
            fsT,
            titleLines.length > 1 && i === 1 ? SKY : NAVY,
            { weight: "800", lineHeight: 1.18 },
          );
      });
      y += titleLines.length * fsT * 1.18 + 26 * u * s;
      if (photo) {
        const ph = Math.min(avail * 0.36, box.w * 0.5) * Math.min(1, s);
        if (!dry) k.image("photo", photo, box.x, y, box.w, ph, { cornerRadius: 24 * u });
        y += ph + 26 * u * s;
      }
      if (slide.body) {
        const fs = 36 * u * s;
        if (!dry)
          k.text("body", slide.body, box.x, y, box.w, fs, SUB, { weight: "500", lineHeight: 1.5 });
        y += k.heightOf(slide.body, fs, box.w, 1.5, "gothic", "500") + 26 * u * s;
      }
      if (items.length) {
        const fs = 36 * u * s;
        const rowH = fs * 2;
        items.forEach((t, i) => {
          const ry = y + i * rowH;
          if (dry) return;
          if (slide.checklist) {
            const cb = fs * 1.05;
            k.rect(`check-${i}-box`, box.x, ry + (rowH - cb) / 2, cb, cb, "#ffffff", {
              stroke: NAVY,
              strokeWidth: Math.max(2, 3.5 * u),
              cornerRadius: 8 * u,
            });
            k.icon(
              `check-${i}-mark`,
              "check",
              box.x + cb * 0.12,
              ry + (rowH - cb) / 2 + cb * 0.06,
              cb * 0.82,
              CORAL,
            );
          } else
            k.ellipse(
              `check-${i}-dot`,
              box.x + fs * 0.3,
              ry + rowH / 2 - fs * 0.18,
              fs * 0.36,
              fs * 0.36,
              SKY,
            );
          k.text(
            `check-${i}`,
            t,
            box.x + fs * 1.55,
            ry + (rowH - fs * 1.3) / 2,
            box.w - fs * 1.55,
            Math.min(fs, k.fit(t, box.w - fs * 1.6, fs, "gothic", "700")),
            NAVY,
            { weight: "700" },
          );
          if (i < items.length - 1)
            k.rect(`check-${i}-line`, box.x, ry + rowH, box.w, 2 * u, "rgba(24,58,90,0.1)");
        });
        y += items.length * rowH + 20 * u * s;
      }
      if (prices.length) {
        const fsN = 38 * u * s;
        const fsP = 46 * u * s;
        const rowH = fsP * 1.85;
        prices.forEach((p, i) => {
          const { name, price } = splitPrice(p);
          const ry = y + i * rowH;
          if (dry) return;
          const nw = Math.min(box.w * 0.55, k.widthOf(name, fsN, "gothic", "700"));
          const pw = Math.min(box.w * 0.45, k.widthOf(price, fsP, "gothic", "800"));
          k.text(
            `menu-${i}-name`,
            name,
            box.x,
            ry + (rowH - fsN * 1.3) / 2,
            box.w * 0.58,
            Math.min(fsN, k.fit(name, box.w * 0.56, fsN, "gothic", "700")),
            NAVY,
            { weight: "700" },
          );
          k.text(
            `menu-${i}-price`,
            price,
            box.x + box.w * 0.45,
            ry + (rowH - fsP * 1.3) / 2,
            box.w * 0.55,
            Math.min(fsP, k.fit(price, box.w * 0.53, fsP, "gothic", "800")),
            CORAL,
            { weight: "800", align: "right" },
          );
          const lx = box.x + nw + 20 * u;
          const lw = box.w - nw - pw - 40 * u;
          if (lw > 30 * u)
            k.rect(`menu-${i}-dots`, lx, ry + rowH / 2 + 4 * u, lw, 0, CLEAR, {
              stroke: "rgba(24,58,90,0.35)",
              strokeWidth: Math.max(2, 3 * u),
              dash: [3 * u, 9 * u],
            });
        });
        y += prices.length * rowH;
      }
      return y - box.y;
    };
    const need = draw(1, true);
    const s = Math.max(0.55, Math.min(1.7, (avail * 0.97) / Math.max(1, need)));
    draw(s, false);
    footer(k, shop.name, index, total);
    return { background: "#9fdcf5", layers: k.L };
  },
};
