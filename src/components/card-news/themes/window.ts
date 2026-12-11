import {
  ORDINALS,
  isPriceItem,
  makeKit,
  pageNo,
  splitPrice,
  type CardTheme,
  type Kit,
} from "../kit";

/**
 * 브라우저 창 (2026-10-23 사용자 레퍼런스: 코발트 테두리 안 흰 창, 정보형 가이드 시리즈).
 * 모든 장이 같은 창 틀: 회색 머리줄(시리즈 이름 + 점 3개) + 오른쪽 스크롤바.
 * 표지 = 작은 윗줄 + 파란 테두리 상자 속 키워드 + 검색창 모양 알약 + 커서,
 * 내용 = 제목(둘째 줄 파랑) + 파란 탭 상자 / 번호 카드 / 체크 목록 / 가격 줄 + ▼▼▼,
 * 마지막 = 파란 테두리 상자 제목 + 혜택 형광펜 줄 + 연락처.
 */

const BLUE = "#2346f0";
const INK = "#121212";
const SUB = "#4a4a4a";
const ORANGE = "#ff8a00";
const BAR = "#ececec";
const LINE = "#c9c9c9";
const BOX = "#f3f4f6";

/** 창 틀: 파란 바탕 + 흰 창 + 머리줄 + 스크롤바. 글 칸(content box)을 돌려준다 */
function frame(k: Kit, barLeft: string, barBold: string, page: string) {
  const { W, H, u } = k;
  k.background(BLUE);
  const m = 46 * u;
  const barH = 74 * u;
  k.rect("window", m, m, W - m * 2, H - m * 2, "#ffffff", {
    stroke: "#1d1d1d",
    strokeWidth: Math.max(2, 2.5 * u),
    locked: true,
    shadow: { color: "rgba(0,0,0,0.18)", blur: 18 * u, y: 8 * u },
  });
  k.rect("bar", m, m, W - m * 2, barH, BAR, {
    stroke: "#1d1d1d",
    strokeWidth: Math.max(2, 2.5 * u),
    locked: true,
  });
  const ty = m + (barH - 30 * u * 1.3) / 2;
  if (barLeft || barBold) {
    const lw = barLeft ? k.widthOf(`${barLeft} `, 30 * u, "gothic", "500") : 0;
    if (barLeft)
      k.text("bar-name", barLeft, m + 28 * u, ty, lw + 10 * u, 30 * u, INK, { weight: "500" });
    if (barBold)
      k.text("bar-series", barBold, m + 28 * u + lw, ty, W - m * 2 - 300 * u - lw, 30 * u, INK, {
        weight: "800",
      });
  }
  if (page)
    k.text("page", page, W - m - 250 * u, ty + 2 * u, 120 * u, 24 * u, "#8a8a8a", {
      align: "right",
    });
  const d = 18 * u;
  const dy = m + (barH - d) / 2;
  k.ellipse("dot-1", W - m - 110 * u, dy, d, d, BLUE);
  k.ellipse("dot-2", W - m - 82 * u, dy, d, d, ORANGE);
  k.ellipse("dot-3", W - m - 54 * u, dy, d, d, "#ffffff", {
    stroke: BLUE,
    strokeWidth: Math.max(2, 2.5 * u),
  });
  // 스크롤바
  const sw = 26 * u;
  const sy = m + barH;
  const sh = H - m - sy;
  k.rect("scroll", W - m - sw, sy, sw, sh, "#f4f4f4", {
    stroke: LINE,
    strokeWidth: Math.max(1, 1.5 * u),
    locked: true,
  });
  k.rect("scroll-thumb", W - m - sw + 5 * u, sy + 8 * u, sw - 10 * u, sh * 0.22, "#cfcfcf", {
    cornerRadius: 6 * u,
    locked: true,
  });
  const pad = 58 * u;
  return {
    x: m + pad,
    y: m + barH + pad * 0.85,
    w: W - m * 2 - pad * 2 - sw,
    bottom: H - m - pad * 0.7,
  };
}

/** 두 줄 제목: 첫 줄 검정, 둘째 줄 파랑 (한 줄이면 파랑 없이) */
function headline(
  k: Kit,
  title: string,
  x: number,
  y: number,
  w: number,
  max: number,
  maxH: number,
  align: "left" | "center" = "left",
) {
  const lines = title
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  const lh = 1.18;
  const fs = Math.min(
    k.fit(lines.join("\n"), w, max, "gothic", "800"),
    maxH / Math.max(1, lines.length * lh),
  );
  lines.forEach((ln, i) =>
    k.text(`title-${i}`, ln, x, y + i * fs * lh, w, fs, lines.length > 1 && i === 1 ? BLUE : INK, {
      weight: "800",
      align,
      lineHeight: lh,
    }),
  );
  return { h: lines.length * fs * lh, fs };
}

/** 돋보기 아이콘 (원 + 손잡이) */
function search(k: Kit, x: number, y: number, s: number, color: string) {
  k.ellipse("search-ring", x, y, s * 0.7, s * 0.7, "rgba(0,0,0,0)", {
    stroke: color,
    strokeWidth: Math.max(2, s * 0.12),
  });
  k.rect("search-handle", x + s * 0.58, y + s * 0.55, s * 0.38, s * 0.12, color, {
    rotation: 45,
    cornerRadius: s * 0.06,
  });
}

export const THEME: CardTheme = {
  id: "card_window",
  name: "브라우저 창",
  desc: "파란 테두리 속 흰 창, 정보·가이드형",
  compose: ({ slide, index, total, shop, label, series, size, photo, cutout }) => {
    const k = makeKit(size);
    const { W, H, u } = k;
    const sq = H < W * 1.1;
    const seriesText = (series ?? "").replace(/\n/g, " ").trim();

    if (slide.kind === "cover") {
      const box = frame(k, "", "", "");
      const lines = slide.title
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      const top = lines.length > 1 ? lines[0] : label || shop.name;
      const key = lines.length > 1 ? lines.slice(1).join(" ") : (lines[0] ?? "");
      const cx = box.x + box.w / 2;
      // 아래 주인공 누끼가 있으면 글 칸을 위로 모은다
      const cutH = cutout ? (box.bottom - box.y) * (sq ? 0.34 : 0.42) : 0;
      const avail = box.bottom - box.y - cutH - 60 * u;
      const fsTop = Math.min(64 * u, k.fit(top, box.w * 0.8, 64 * u, "gothic", "500"));
      const fsKey = Math.min(
        (sq ? 118 : 132) * u,
        k.fit(key, box.w * 0.78, 140 * u, "gothic", "800"),
      );
      const keyBoxW = Math.min(box.w, k.widthOf(key, fsKey, "gothic", "800") + fsKey * 1.4);
      const keyBoxH = fsKey * 1.55;
      const fsSub = 38 * u;
      const pillH = 92 * u;
      const used =
        (top ? fsTop * 1.3 + 22 * u : 0) +
        keyBoxH +
        26 * u +
        (slide.body ? fsSub * 1.3 + 50 * u : 30 * u) +
        pillH;
      let y = box.y + Math.max(20 * u, (avail - used) / 2);
      k.icon("spark-a", "asterisk", box.x + box.w * 0.14, y - 18 * u, 64 * u, ORANGE);
      if (top) {
        k.text("cover-top", top, box.x, y, box.w, fsTop, INK, { weight: "500", align: "center" });
        k.icon(
          "spark-b",
          "sparkle",
          cx + k.widthOf(top, fsTop, "gothic", "500") / 2 + 8 * u,
          y - 24 * u,
          46 * u,
          BLUE,
          15,
        );
        y += fsTop * 1.3 + 22 * u;
      }
      k.rect("key-box", cx - keyBoxW / 2, y, keyBoxW, keyBoxH, "#ffffff", {
        stroke: BLUE,
        strokeWidth: 8 * u,
      });
      k.text(
        "cover-key",
        key,
        cx - keyBoxW / 2,
        y + (keyBoxH - fsKey * 1.2) / 2,
        keyBoxW,
        fsKey,
        BLUE,
        { weight: "800", align: "center", lineHeight: 1.2 },
      );
      k.icon(
        "key-tri",
        "tri",
        cx + keyBoxW / 2 - 50 * u,
        y + keyBoxH / 2 - 9 * u,
        22 * u,
        BLUE,
        0,
        18 * u,
      );
      y += keyBoxH + 26 * u;
      if (slide.body) {
        k.text("sub", slide.body, box.x, y, box.w, fsSub, SUB, { weight: "500", align: "center" });
        y += fsSub * 1.3 + 50 * u;
      } else y += 30 * u;
      // 검색창 모양 알약
      const pillText = shop.name || "자세히 보기";
      const fsPill = Math.min(46 * u, k.fit(pillText, box.w * 0.62, 46 * u, "gothic", "800"));
      const pillW = Math.min(box.w * 0.86, k.widthOf(pillText, fsPill, "gothic", "800") + 230 * u);
      k.rect("pill", cx - pillW / 2, y, pillW, pillH, BLUE, { cornerRadius: pillH / 2 });
      k.text(
        "pill-text",
        pillText,
        cx - pillW / 2,
        y + (pillH - fsPill * 1.25) / 2,
        pillW - 70 * u,
        fsPill,
        "#ffffff",
        { weight: "800", align: "center", lineHeight: 1.25 },
      );
      search(k, cx + pillW / 2 - 92 * u, y + 20 * u, 56 * u, "#ffffff");
      k.icon(
        "cursor",
        "cursor",
        cx + pillW / 2 - 70 * u,
        y + pillH - 4 * u,
        74 * u,
        "#ffffff",
        -12,
      );
      k.icon(
        "cursor-line",
        "cursor",
        cx + pillW / 2 - 76 * u,
        y + pillH - 12 * u,
        70 * u,
        BLUE,
        -12,
      );
      if (cutout)
        k.image("cutout", cutout, cx - (cutH * 9) / 32, box.bottom - cutH, (cutH * 9) / 16, cutH);
      else if (shop.name)
        k.text("brand", shop.name, box.x, box.bottom - 50 * u, box.w, 40 * u, BLUE, {
          font: "heavy",
          align: "center",
        });
      return { background: BLUE, layers: k.L };
    }

    const box = frame(k, shop.name, seriesText, pageNo(index, total));

    if (slide.kind === "cta") {
      let y = box.y + 10 * u;
      // 파란 테두리 상자 제목 + 주황 별 터짐
      const lines = slide.title
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      const fs = Math.min(
        k.fit(lines.join("\n"), box.w * 0.82, (sq ? 92 : 104) * u, "gothic", "800"),
        (H * 0.2) / Math.max(1, lines.length * 1.2),
      );
      const tw = Math.min(
        box.w,
        Math.max(...lines.map((l) => k.widthOf(l, fs, "gothic", "800"))) + fs * 1.2,
      );
      const th = lines.length * fs * 1.2 + fs * 0.7;
      const tx = box.x + (box.w - tw) / 2;
      k.rect("title-box", tx, y, tw, th, "#ffffff", { stroke: BLUE, strokeWidth: 8 * u });
      lines.forEach((ln, i) =>
        k.text(`title-${i}`, ln, tx, y + fs * 0.35 + i * fs * 1.2, tw, fs, BLUE, {
          weight: "800",
          align: "center",
          lineHeight: 1.2,
        }),
      );
      k.icon("burst", "burst", tx + tw - 70 * u, y - 52 * u, 120 * u, ORANGE, 0);
      y += th + 44 * u;
      if (shop.benefit) {
        const fb = Math.min(46 * u, k.fit(shop.benefit, box.w * 0.9, 46 * u, "gothic", "800"));
        const bw = k.widthOf(shop.benefit, fb, "gothic", "800") + fb * 1.1;
        k.rect("benefit-bg", box.x + (box.w - bw) / 2, y, bw, fb * 1.45, BLUE);
        k.text(
          "benefit",
          shop.benefit,
          box.x + (box.w - bw) / 2,
          y + fb * 0.12,
          bw,
          fb,
          "#ffffff",
          { weight: "800", align: "center" },
        );
        y += fb * 1.45 + 30 * u;
      }
      if (slide.body) {
        const fsb = 36 * u;
        k.text("body", slide.body, box.x, y, box.w, fsb, SUB, {
          weight: "500",
          align: "center",
          lineHeight: 1.45,
        });
        y += k.heightOf(slide.body, fsb, box.w, 1.45, "gothic", "500") + 40 * u;
      }
      const rows = [
        ["전화", shop.phone],
        ["주소", shop.address],
        ["기간", shop.period],
      ].filter(([, v]) => v);
      if (rows.length) {
        const rowH = Math.min(118 * u, (box.bottom - 120 * u - y) / rows.length);
        k.rect("info-box", box.x, y, box.w, rowH * rows.length + 30 * u, BOX, {
          cornerRadius: 24 * u,
        });
        rows.forEach(([t, v], i) => {
          const ry = y + 15 * u + i * rowH;
          const lf = 30 * u;
          const lw = lf * 3.2;
          k.rect(`info-${i}-chip`, box.x + 28 * u, ry + (rowH - lf * 1.9) / 2, lw, lf * 1.9, BLUE, {
            cornerRadius: lf,
          });
          k.text(
            `info-${i}-label`,
            t,
            box.x + 28 * u,
            ry + (rowH - lf * 1.25) / 2,
            lw,
            lf,
            "#ffffff",
            { weight: "700", align: "center" },
          );
          const big = t === "전화";
          const vw = box.w - lw - 80 * u;
          const fv = big
            ? Math.min(60 * u, k.fit(v, vw, 60 * u, "gothic", "800"))
            : Math.min(36 * u, k.fit(v, vw * 1.8, 36 * u, "gothic", "500"));
          k.text(`info-${i}`, v, box.x + lw + 52 * u, ry + (rowH - fv * 1.25) / 2, vw, fv, INK, {
            weight: big ? "800" : "500",
          });
        });
      }
      k.text("brand", shop.name, box.x, box.bottom - 40 * u, box.w, 38 * u, BLUE, {
        font: "heavy",
        align: "center",
      });
      return { background: BLUE, layers: k.L };
    }

    // 내용 장
    let y = box.y;
    const tMax = (photo ? (sq ? 66 : 78) : sq ? 80 : 92) * u;
    const t = headline(k, slide.title, box.x, y, box.w - 60 * u, tMax, H * (photo ? 0.15 : 0.19));
    k.icon("burst", "burst", box.x + box.w - 74 * u, y - 6 * u, 74 * u, ORANGE, 0);
    // 첫 줄 아래 물결 대신 짧은 밑줄
    const firstW = Math.min(
      box.w * 0.5,
      k.widthOf(slide.title.split("\n")[0]?.trim().split(" ")[0] ?? "", t.fs, "gothic", "800"),
    );
    k.rect("title-underline", box.x, y + t.fs * 1.12, firstW, 5 * u, BLUE, { cornerRadius: 3 * u });
    y += t.h + 34 * u;
    if (photo) {
      const ph = (box.bottom - y) * (sq ? 0.26 : 0.34);
      k.image("photo", photo, box.x, y, box.w, ph, {
        cornerRadius: 22 * u,
        stroke: INK,
        strokeWidth: Math.max(2, 2.5 * u),
      });
      y += ph + 28 * u;
    }
    const triH = 30 * u;
    const avail = box.bottom - triH - 30 * u - y;
    const prices = slide.points.filter(isPriceItem).slice(0, 6);
    const plain = slide.points.filter((p) => !isPriceItem(p)).slice(0, 4);
    const tag =
      slide.tag?.trim() ||
      (prices.length
        ? "메뉴·가격"
        : slide.checklist
          ? "체크리스트"
          : `${ORDINALS[Math.max(0, index - 1)] ?? ""} 이야기`);

    /** 정보 상자: 파란 탭 + 파란 테두리 상자 안에 설명·목록. dry = 높이만 잰다 */
    const draw = (s: number, dry: boolean) => {
      const inner = box.w - 56 * u;
      const ix = box.x + 28 * u;
      const fsTag = 32 * u * Math.min(1, s * 1.1);
      const tabH = fsTag * 1.9;
      let yy = y + tabH;
      const startBox = yy;
      yy += 26 * u * s;
      if (slide.body) {
        const fs = 34 * u * s;
        if (!dry)
          k.text("body", slide.body, ix, yy, inner, fs, SUB, { weight: "500", lineHeight: 1.5 });
        yy += k.heightOf(slide.body, fs, inner, 1.5, "gothic", "500") + 24 * u * s;
      }
      if (prices.length) {
        const fsN = 36 * u * s;
        const fsP = 42 * u * s;
        const rowH = fsP * 1.9;
        prices.forEach((p, i) => {
          const { name, price } = splitPrice(p);
          const ry = yy + i * rowH;
          if (!dry) {
            k.text(
              `menu-${i}-name`,
              name,
              ix,
              ry + (rowH - fsN * 1.3) / 2,
              inner * 0.6,
              Math.min(fsN, k.fit(name, inner * 0.58, fsN, "gothic", "700")),
              INK,
              { weight: "700" },
            );
            k.text(
              `menu-${i}-price`,
              price,
              ix + inner * 0.45,
              ry + (rowH - fsP * 1.3) / 2,
              inner * 0.55,
              Math.min(fsP, k.fit(price, inner * 0.53, fsP, "gothic", "800")),
              BLUE,
              { weight: "800", align: "right" },
            );
            if (i < prices.length - 1)
              k.rect(`menu-${i}-line`, ix, ry + rowH, inner, 1.5 * u, "#dfe3f5");
          }
        });
        yy += prices.length * rowH + 14 * u * s;
      }
      if (plain.length && slide.checklist) {
        const fs = 34 * u * s;
        const rowH = fs * 1.85;
        plain.forEach((p, i) => {
          if (!dry) {
            k.icon(
              `check-${i}`,
              "check",
              ix,
              yy + i * rowH + (rowH - fs * 0.95) / 2,
              fs * 0.95,
              BLUE,
            );
            k.text(
              `check-${i}-text`,
              p,
              ix + fs * 1.4,
              yy + i * rowH + (rowH - fs * 1.3) / 2,
              inner - fs * 1.4,
              fs,
              INK,
              { weight: "600" },
            );
          }
        });
        yy += plain.length * rowH + 10 * u * s;
      } else if (plain.length) {
        // 번호 카드: 2개 넘으면 두 칸씩
        const cols = plain.length > 2 ? 2 : 1;
        const gap = 18 * u * s;
        const cw = (inner - gap * (cols - 1)) / cols;
        const fs = 32 * u * s;
        const ch = fs * 2.6;
        plain.forEach((p, i) => {
          const cx = ix + (i % cols) * (cw + gap);
          const cy = yy + Math.floor(i / cols) * (ch + gap);
          if (!dry) {
            k.rect(`card-${i}`, cx, cy, cw, ch, BOX, { cornerRadius: 14 * u });
            const nb = fs * 1.05;
            k.rect(`card-${i}-num-bg`, cx + cw - nb - 12 * u, cy + 12 * u, nb, nb, BLUE, {
              cornerRadius: 6 * u,
            });
            k.text(
              `card-${i}-num`,
              String(i + 1),
              cx + cw - nb - 12 * u,
              cy + 12 * u + (nb - fs * 0.8 * 1.25) / 2,
              nb,
              fs * 0.8,
              "#ffffff",
              { weight: "800", align: "center" },
            );
            const ff = Math.min(fs, k.fit(p, cw - nb - 50 * u, fs, "gothic", "800"));
            k.text(
              `card-${i}-text`,
              p,
              cx + 22 * u,
              cy + (ch - ff * 1.3) / 2,
              cw - nb - 44 * u,
              ff,
              INK,
              { weight: "800" },
            );
          }
        });
        yy += Math.ceil(plain.length / cols) * (ch + gap) - gap + 14 * u * s;
      }
      yy += 18 * u * s;
      if (!dry) {
        k.rect("info-box", box.x, startBox, box.w, yy - startBox, "#ffffff", {
          stroke: BLUE,
          strokeWidth: Math.max(2, 3.5 * u),
          cornerRadius: [0, 26 * u, 26 * u, 26 * u],
        });
        const tabW = Math.min(box.w * 0.8, k.widthOf(tag, fsTag, "gothic", "700") + fsTag * 2.4);
        k.rect("tab", box.x, startBox - tabH, tabW, tabH, BLUE, {
          cornerRadius: [18 * u, 34 * u, 0, 0],
        });
        k.text(
          "tab-text",
          tag,
          box.x + fsTag * 0.9,
          startBox - tabH + (tabH - fsTag * 1.25) / 2,
          tabW - fsTag * 1.2,
          fsTag,
          "#ffffff",
          { weight: "700", lineHeight: 1.25 },
        );
        // 상자를 다른 글보다 뒤로 보낸다
        const boxLayers = k.L.splice(k.L.length - 3, 3);
        const at = k.L.findIndex(
          (l) =>
            l.id === "body" ||
            l.id.startsWith("menu-") ||
            l.id.startsWith("check-") ||
            l.id.startsWith("card-"),
        );
        k.L.splice(at < 0 ? k.L.length : at, 0, ...boxLayers);
      }
      return yy - y;
    };
    const need = draw(1, true);
    const s = Math.max(0.6, Math.min(1.6, (avail * 0.96) / Math.max(1, need)));
    const used = draw(s, false);
    // ▼▼▼
    const ty = Math.min(box.bottom - triH, y + used + Math.max(20 * u, (avail - used) * 0.5));
    ["#2346f0", ORANGE, "#2346f0"].forEach((c, i) =>
      k.icon(`tri-${i}`, "tri", box.x + box.w / 2 - 60 * u + i * 42 * u, ty, 34 * u, c, 0, triH),
    );
    return { background: BLUE, layers: k.L };
  },
};
