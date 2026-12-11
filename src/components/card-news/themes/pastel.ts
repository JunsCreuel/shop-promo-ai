import { ORDINALS, isPriceItem, makeKit, pageNo, splitPrice } from "../kit";
import type { CardTheme, ThemeInput, ThemeOutput } from "../kit";
import type { FontKey } from "../../banner-editor/templates";
import { stickerText } from "../stickerText";

/**
 * 파스텔 프레임 (레퍼런스: "반려동물에게 위험한 음식은?").
 * 모든 장이 같은 연보라 바탕 + 흰 둥근 테두리 틀 + 위쪽 흰 알약 라벨(양옆 별)을 쓰고 글만 바뀐다.
 *   표지 = 가운데 큰 흰 제목 + 부제, 주인공 누끼가 틀 아래에서 크게 쏙 (없으면 사진 카드·스티커)
 *   내용 = 가운데 제목·설명 + 흰 알약(항목)·체크 줄·가격 줄, 이 장 사진은 흰 테두리 카드, 누끼는 작게 반복
 *   마무리 = 제목 + 흰 카드(가게 이름·전화·위치·기간) + 혜택 별 스티커
 * 글이 길면 글자·간격을 함께 줄이고, 그래도 넘치면 작은 누끼를 뺀다 (글이 겹치지 않게).
 */

const C = {
  bg: "#a7a3f2",
  white: "#ffffff",
  ink: "#37307a", // 흰 판 위 글
  accent: "#5f52e0", // 라벨·가격·체크
  soft: "#ecebff", // 흰 판 안 연보라
  shade: "rgba(74,64,186,0.5)", // 제목 그림자
  star: "#ffe066",
  pink: "#ff9cc4",
};
const CLEAR = "rgba(0,0,0,0)";
/** 누끼 틀 비율 (가로/세로 = 9:16) */
const CUT = 9 / 16;
/** 누끼 틀 중 화면 안에 보이는 몫 (나머지는 아래로 잘림 = 쏙 올라온 느낌) */
const PEEK = 0.8;

/** 세로로 쌓는 한 덩어리. flex = 남는 자리만큼 더 커질 수 있는 높이 (사진) */
type Block = { h: number; gap: number; flex?: number; draw: (y: number, extra: number) => void };

/** 회전한 상자의 왼쪽 위 (가운데를 지키게. 캔버스는 왼쪽 위를 축으로 돈다) */
function rotTopLeft(cx: number, cy: number, w: number, h: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  return {
    x: cx - (w / 2) * Math.cos(a) + (h / 2) * Math.sin(a),
    y: cy - (w / 2) * Math.sin(a) - (h / 2) * Math.cos(a),
  };
}

/** 빈칸에서 n 줄로 (가장 긴 줄이 가장 짧아지게 나눔) */
function splitLines(t: string, n: number): string {
  const words = t.trim().split(/\s+/);
  if (n <= 1 || words.length < 2) return words.join(" ");
  let best: string[] = [words.join(" ")];
  let bestMax = Infinity;
  const walk = (from: number, left: number, acc: string[]) => {
    if (left === 1) {
      const all = [...acc, words.slice(from).join(" ")];
      const mx = Math.max(...all.map((x) => x.length));
      if (mx <= bestMax) [best, bestMax] = [all, mx]; // 같으면 윗줄이 긴 쪽
      return;
    }
    for (let i = from + 1; i <= words.length - left + 1; i++)
      walk(i, left - 1, [...acc, words.slice(from, i).join(" ")]);
  };
  walk(0, Math.min(n, words.length), []);
  return best.join("\n");
}

function compose(input: ThemeInput): ThemeOutput {
  const { slide, index, total, shop, size, bg, photo, cutout } = input;
  const k = makeKit(size);
  const { W, H, u } = k;
  k.background(C.bg);

  const m = 44 * u; // 틀 선 위치
  const x0 = m + 52 * u; // 글 칸 왼쪽
  const cw = W - x0 * 2;
  k.rect("frame", m, m, W - m * 2, H - m * 2, CLEAR, {
    stroke: C.white,
    strokeWidth: k.r(4 * u),
    cornerRadius: k.r(40 * u),
    locked: true,
  });

  /** 화면이 줄을 바꾸는 방식(빈칸 단위)으로 센 줄 수 */
  const lines = (t: string, fs: number, w: number, font: FontKey, weight = "400") =>
    t.split("\n").reduce((n, ln) => {
      let cnt = 1;
      let cur = "";
      for (const wd of ln.split(" ")) {
        const next = cur ? `${cur} ${wd}` : wd;
        if (cur && k.widthOf(next, fs, font, weight) > w - 2 * u) {
          cnt += 1;
          cur = wd;
        } else cur = next;
        cnt += Math.floor(k.widthOf(wd, fs, font, weight) / Math.max(1, w));
      }
      return n + cnt;
    }, 0);
  /** 줄 수를 넘지 않게 (한 줄 글이 넘치면 글자를 줄이고, 그래도 넘치면 줄바꿈) */
  const shrink = (t: string, w: number, max: number, font: FontKey, weight = "400", floor = 0.72) =>
    Math.max(max * floor, k.fit(t, w, max, font, weight));

  // 맨 아래: 가게 이름 · 쪽 번호 (틀 안 양쪽 구석)
  const fFs = 24 * u;
  const fY = H - m - 26 * u - fFs * 1.3;
  const footer = () => {
    const pg = pageNo(index, total);
    const pw = k.widthOf(pg, fFs, "suit", "700") + 8 * u;
    k.text("foot-page", pg, W - x0 - pw, fY, pw, fFs, C.white, {
      font: "suit",
      weight: "700",
      align: "right",
      opacity: 0.9,
    });
    if (shop.name.trim()) {
      const nw = W * 0.28;
      k.text(
        "foot-name",
        shop.name.trim(),
        x0,
        fY,
        nw,
        Math.min(fFs, k.fit(shop.name.trim(), nw, fFs, "suit", "700")),
        C.white,
        { font: "suit", weight: "700", opacity: 0.9 },
      );
    }
  };

  // 위: 흰 알약 라벨 (양옆 별)
  const pillTop = m + 50 * u;
  const pillH = 72 * u;
  const pill = (t: string) => {
    const fs0 = 36 * u;
    const ic = 27 * u;
    const gap = 14 * u;
    const px0 = 30 * u;
    const maxTw = cw - 2 * (px0 + ic + gap);
    const fs = Math.min(fs0, k.fit(t, maxTw, fs0, "bubble"));
    const tw = k.widthOf(t, fs, "bubble") * 1.03 + 4 * u;
    const pw = tw + 2 * (px0 + ic + gap);
    const px = (W - pw) / 2;
    k.rect("tag-pill", px, pillTop, pw, pillH, C.white, {
      cornerRadius: k.r(pillH / 2),
      shadow: { color: "rgba(74,64,186,0.25)", blur: k.r(14 * u), y: k.r(4 * u) },
    });
    k.icon("tag-star-l", "star", px + px0, pillTop + (pillH - ic) / 2, ic, C.accent);
    k.icon("tag-star-r", "star", px + pw - px0 - ic, pillTop + (pillH - ic) / 2, ic, C.accent);
    k.text(
      "tag",
      t,
      px + px0 + ic + gap,
      pillTop + (pillH - fs * 1.2) / 2 + 2 * u,
      tw,
      fs,
      C.accent,
      { font: "bubble", align: "center", lineHeight: 1.2 },
    );
  };
  const top = pillTop + pillH + 44 * u;

  // ───── 덩어리 만들기 (s = 글자·간격 배율) ─────

  const titleBlock = (t: string, max: number, s: number, gap = 0): Block | null => {
    const tt = t.trim();
    if (!tt) return null;
    const lh = 1.2;
    const fs = shrink(tt, cw, max * s, "bubble", "400", 0.62);
    const h = lines(tt, fs, cw, "bubble") * fs * lh;
    return {
      h,
      gap,
      draw: (y) =>
        k.text("title", tt, x0, y, cw, fs, C.white, {
          font: "bubble",
          align: "center",
          lineHeight: lh,
          shadow: { color: C.shade, blur: 0, x: 0, y: k.r(fs * 0.06) },
        }),
    };
  };

  const bodyBlock = (t: string, max: number, s: number, gap: number): Block | null => {
    const tt = t.trim();
    if (!tt) return null;
    const lh = 1.5;
    const fs = max * s;
    const n = lines(tt, fs, cw * 0.94, "suit", "700");
    // 여러 줄이면 줄 길이가 비슷해지는 가장 좁은 폭으로 (마지막 줄만 짧게 남지 않게)
    let lo = cw * 0.5;
    let hi = cw * 0.94;
    if (n > 1)
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) / 2;
        if (lines(tt, fs, mid, "suit", "700") <= n) hi = mid;
        else lo = mid;
      }
    const w = Math.min(cw, hi + 6 * u);
    const h = n * fs * lh;
    return {
      h,
      gap,
      draw: (y) =>
        k.text("body", tt, x0 + (cw - w) / 2, y, w, fs, C.white, {
          font: "suit",
          weight: "700",
          align: "center",
          lineHeight: lh,
          shadow: { color: "rgba(60,50,160,0.28)", blur: k.r(6 * u), y: k.r(2 * u) },
        }),
    };
  };

  /** 이 장 사진: 흰 테두리 둥근 카드 (남는 자리만큼 키움) */
  const photoBlock = (src: string, s: number, gap: number): Block => {
    const pw = cw * 0.86;
    const b = 12 * u;
    const minH = pw * (s >= 0.86 ? 0.46 : 0.3) * s; // 글이 많으면 사진을 먼저 줄인다
    const maxH = pw * 0.72;
    return {
      h: minH,
      gap,
      flex: Math.max(0, maxH - minH),
      draw: (y, extra) => {
        const h = minH + extra;
        const px = (W - pw) / 2;
        k.rect("photo-card", px, y, pw, h, C.white, {
          cornerRadius: k.r(38 * u),
          shadow: { color: "rgba(60,50,160,0.25)", blur: k.r(24 * u), y: k.r(8 * u) },
        });
        k.image("photo", src, px + b, y + b, pw - b * 2, h - b * 2, { cornerRadius: k.r(28 * u) });
      },
    };
  };

  /** 항목: 체크 줄 / 이름·가격 줄 / 흰 알약 */
  const listBlock = (s: number, gap: number): Block | null => {
    const items = slide.points
      .map((p) => p.trim())
      .filter(Boolean)
      .slice(0, 6);
    if (!items.length) return null;
    const fs = 36 * u * s;
    const g = 16 * u * s;
    const padX = fs * 0.8;
    const rad = k.r(26 * u * s);
    const tight = items.length > 4 ? 0.84 : 1; // 항목이 많으면 줄 높이를 좁게

    if (slide.checklist) {
      const box = fs * 1.15;
      const tx = padX + box + fs * 0.6;
      const tw = cw - tx - padX;
      const rows = items.map((p) => {
        const f = shrink(p, tw, fs, "suit", "700", 0.8);
        const n = lines(p, f, tw, "suit", "700");
        return { p, f, n, h: Math.max(fs * 2.2 * tight, n * f * 1.3 + fs * 0.9) };
      });
      return {
        h: rows.reduce((a, r) => a + r.h, 0) + g * (rows.length - 1),
        gap,
        draw: (y) => {
          let yy = y;
          rows.forEach((r, i) => {
            k.rect(`check-${i}-bg`, x0, yy, cw, r.h, C.white, { cornerRadius: rad });
            k.rect(`check-${i}-box`, x0 + padX, yy + (r.h - box) / 2, box, box, C.soft, {
              stroke: C.accent,
              strokeWidth: k.r(3 * u),
              cornerRadius: k.r(9 * u * s),
            });
            k.icon(
              `check-${i}-mark`,
              "check",
              x0 + padX + box * 0.14,
              yy + (r.h - box) / 2 + box * 0.12,
              box * 0.72,
              C.accent,
            );
            k.text(`check-${i}`, r.p, x0 + tx, yy + (r.h - r.n * r.f * 1.3) / 2, tw, r.f, C.ink, {
              font: "suit",
              weight: "700",
            });
            yy += r.h + g;
          });
        },
      };
    }

    if (items.some(isPriceItem)) {
      const pf = fs * 1.12;
      const dot = fs * 0.32;
      const rows = items.map((p) => {
        const { name, price } = isPriceItem(p) ? splitPrice(p) : { name: p, price: "" };
        const pwid = price ? k.widthOf(price, pf, "bubble") * 1.03 + 4 * u : 0;
        const nx = padX + dot + fs * 0.5;
        const nw = cw - nx - padX - (pwid ? pwid + fs * 0.6 : 0);
        const f = shrink(name, nw, fs, "suit", "700", 0.75);
        const n = lines(name, f, nw, "suit", "700");
        return {
          name,
          price,
          pwid,
          nx,
          nw,
          f,
          n,
          h: Math.max(fs * 2.3 * tight, n * f * 1.3 + fs * 0.9),
        };
      });
      return {
        h: rows.reduce((a, r) => a + r.h, 0) + g * (rows.length - 1),
        gap,
        draw: (y) => {
          let yy = y;
          rows.forEach((r, i) => {
            k.rect(`menu-${i}-bg`, x0, yy, cw, r.h, C.white, { cornerRadius: rad });
            k.ellipse(`menu-${i}-dot`, x0 + padX, yy + (r.h - dot) / 2, dot, dot, C.accent);
            k.text(
              `menu-${i}`,
              r.name,
              x0 + r.nx,
              yy + (r.h - r.n * r.f * 1.3) / 2,
              r.nw,
              r.f,
              C.ink,
              { font: "suit", weight: "700" },
            );
            if (r.price)
              k.text(
                `menu-${i}-price`,
                r.price,
                x0 + cw - padX - r.pwid,
                yy + (r.h - pf * 1.2) / 2 + 2 * u,
                r.pwid,
                pf,
                C.accent,
                { font: "bubble", align: "right", lineHeight: 1.2 },
              );
            yy += r.h + g;
          });
        },
      };
    }

    // 흰 알약: 같은 폭으로 쌓고, 반짝이 + 글을 가운데에
    const ic = fs * 0.75;
    const icGap = fs * 0.4;
    const maxTw = cw - padX * 2 - ic - icGap;
    const rows = items.map((p) => {
      const f = shrink(p, maxTw, fs, "bubble", "400", 0.8);
      const n = lines(p, f, maxTw, "bubble");
      const tw = Math.min(
        maxTw,
        Math.max(...p.split("\n").map((ln) => k.widthOf(ln, f, "bubble") * 1.03)) + 4 * u,
      );
      return { p, f, n, tw, h: Math.max(fs * 2.05 * tight, n * f * 1.25 + fs * 0.9) };
    });
    const pw = Math.min(cw, Math.max(cw * 0.6, ...rows.map((r) => r.tw + padX * 2 + ic + icGap)));
    return {
      h: rows.reduce((a, r) => a + r.h, 0) + g * (rows.length - 1),
      gap,
      draw: (y) => {
        let yy = y;
        const px = (W - pw) / 2;
        rows.forEach((r, i) => {
          k.rect(`point-${i}-bg`, px, yy, pw, r.h, C.white, {
            cornerRadius: k.r(Math.min(r.h / 2, 60 * u)),
          });
          const gx = (W - (ic + icGap + r.tw)) / 2;
          k.icon(`point-${i}-icon`, "sparkle", gx, yy + (r.h - ic) / 2, ic, C.accent);
          k.text(
            `point-${i}`,
            r.p,
            gx + ic + icGap,
            yy + (r.h - r.n * r.f * 1.25) / 2 + 2 * u,
            r.tw,
            r.f,
            C.accent,
            { font: "bubble", lineHeight: 1.25 },
          );
          yy += r.h + g;
        });
      },
    };
  };

  /** 마무리 카드: 가게 이름 + 전화·위치·기간 (혜택은 오른쪽 위에 별 스티커) */
  const cardBlock = (s: number, gap: number): Block => {
    const padC = 40 * u * s;
    const iw = cw - padC * 2;
    const benefit = shop.benefit.trim();
    const d = benefit ? 210 * u * s : 0;
    const above = d * 0.4; // 스티커가 카드 위로 튀어나오는 몫
    const reserve = d ? d * 0.8 + 12 * u : 0;
    const name = shop.name.trim();
    const nmax = 64 * u * s;
    const nameW = iw - reserve * 2;
    const nf = name ? shrink(name, nameW, nmax, "bubble", "400", 0.6) : 0;
    const nh = name ? lines(name, nf, nameW, "bubble") * nf * 1.2 : 0;
    const head = Math.max(padC + nh, d ? d * 0.6 + 10 * u : 0);
    const rows = [
      ["전화", shop.phone],
      ["위치", shop.address],
      ["기간", shop.period],
    ]
      .map(([l, v]) => [l, v.trim()])
      .filter(([, v]) => v);
    const lf = 28 * u * s;
    const chipW = k.widthOf("위치", lf, "bubble") + lf * 1.5;
    const chipH = lf * 1.9;
    const vf = 36 * u * s;
    const vx = chipW + 20 * u * s;
    const vw = iw - vx;
    const rg = 18 * u * s;
    const rowsM = rows.map(([l, v]) => {
      const f = shrink(v, vw, vf, "suit", "600", 0.8);
      const n = lines(v, f, vw, "suit", "600");
      return { l, v, f, n, h: Math.max(chipH, n * f * 1.35) };
    });
    const divGap = 26 * u * s;
    const rowsH = rowsM.reduce((a, r) => a + r.h, 0) + rg * Math.max(0, rowsM.length - 1);
    const cardH = head + (rowsM.length ? divGap * 2 + 3 * u + rowsH : 0) + padC;
    return {
      h: above + cardH,
      gap,
      draw: (y) => {
        const cy = y + above;
        k.rect("info-card", x0, cy, cw, cardH, C.white, {
          cornerRadius: k.r(36 * u),
          shadow: { color: "rgba(60,50,160,0.25)", blur: k.r(24 * u), y: k.r(8 * u) },
        });
        if (name)
          k.text(
            "info-name",
            name,
            x0 + padC + reserve,
            cy + padC + (head - padC - nh) / 2,
            nameW,
            nf,
            C.accent,
            { font: "bubble", align: "center", lineHeight: 1.2 },
          );
        let yy = cy + head;
        if (rowsM.length) {
          yy += divGap;
          k.rect("info-line", x0 + padC, yy, iw, 3 * u, C.soft, { cornerRadius: k.r(2 * u) });
          yy += 3 * u + divGap;
          rowsM.forEach((r, i) => {
            k.rect(`info-${i}-chip`, x0 + padC, yy + (r.h - chipH) / 2, chipW, chipH, C.soft, {
              cornerRadius: k.r(chipH / 2),
            });
            k.text(
              `info-${i}-label`,
              r.l,
              x0 + padC,
              yy + (r.h - lf * 1.2) / 2 + 2 * u,
              chipW,
              lf,
              C.accent,
              { font: "bubble", align: "center", lineHeight: 1.2 },
            );
            k.text(
              `info-${i}`,
              r.v,
              x0 + padC + vx,
              yy + (r.h - r.n * r.f * 1.35) / 2,
              vw,
              r.f,
              C.ink,
              { font: "suit", weight: "600", lineHeight: 1.35 },
            );
            yy += r.h + rg;
          });
        }
        if (benefit) {
          // 별 터짐 스티커 (카드 오른쪽 위 모서리에 걸쳐)
          const cx = x0 + cw - d * 0.3;
          const ccy = cy + d * 0.1;
          const rot = -10;
          const at = rotTopLeft(cx, ccy, d, d, rot);
          k.icon("benefit-burst", "burst", at.x, at.y, d, C.star, rot);
          // 1~3줄 중 글자가 가장 커지는 쪽 (별 안쪽 지름 약 0.62d)
          const tw = d * 0.64;
          const opts = [1, 2, 3].map((nl) => {
            // 스티커에는 혜택의 핵심만 (P-006 2차: 전체를 넣어 안 읽힐 만큼 작았다)
            const t = splitLines(stickerText(benefit), nl);
            const n = t.split("\n").length;
            return {
              t,
              n,
              f: Math.min(d * 0.2, k.fit(t, tw * 0.94, d * 0.2, "bubble"), (d * 0.56) / (n * 1.15)),
            };
          });
          const { t: two, n, f } = opts.reduce((a, b) => (b.f > a.f * 1.12 ? b : a));
          const th = n * f * 1.15;
          const tat = rotTopLeft(cx, ccy, tw, th, rot);
          k.text("benefit", two, tat.x, tat.y, tw, f, C.ink, {
            font: "bubble",
            align: "center",
            lineHeight: 1.15,
            rotation: rot,
          });
        }
      },
    };
  };

  /** 덩어리들을 [a, b] 칸에 맞는 가장 큰 배율로 쌓는다. 남는 자리는 사진이 먼저 먹고, 나머지는 가운데 맞춤 */
  const fitStack = (
    make: (s: number) => (Block | null)[],
    a: number,
    b: number,
    minS: number,
    maxS = 1,
  ) => {
    for (let s = maxS; s >= minS - 1e-6; s -= 0.04) {
      const bs = make(s).filter((x): x is Block => Boolean(x));
      const need = bs.reduce((acc, x, i) => acc + x.h + (i ? x.gap : 0), 0);
      if (need <= b - a) return { bs, need };
    }
    return null;
  };
  const place = (res: { bs: Block[]; need: number }, a: number, b: number) => {
    let left = b - a - res.need;
    const flex = res.bs.find((x) => x.flex);
    const extra = flex ? Math.min(left, flex.flex ?? 0) : 0;
    left -= extra;
    let y = a + left / 2;
    res.bs.forEach((x, i) => {
      if (i) y += x.gap;
      const e = x === flex ? extra : 0;
      x.draw(y, e);
      y += x.h + e;
    });
  };

  /** 작은 누끼 (아래 가운데, 틀 선 위로 쏙) */
  const smallCut = (boxH: number) => {
    if (!cutout || !boxH) return;
    const cw2 = boxH * CUT;
    k.image("cutout", cutout, (W - cw2) / 2, H - boxH * PEEK, cw2, boxH);
  };

  /** 내용·마무리 장: 작은 누끼를 둘 수 있으면 두고, 글이 넘치면 누끼를 줄이거나 뺀다 (이 장 사진이 있으면 사진이 주인공) */
  const flow = (make: (s: number) => (Block | null)[]) => {
    const bottomFree = fY - 34 * u;
    const sizes = cutout && !photo ? [0.34, 0.27].map((f) => f * H) : [];
    for (const boxH of sizes) {
      const b = H - boxH * PEEK - 22 * u;
      const res = fitStack(make, top, b, 0.92, 1.3);
      if (res) {
        place(res, top, b);
        smallCut(boxH);
        return;
      }
    }
    const res = fitStack(make, top, bottomFree, 0.5, 1.3) ?? fitStack(make, top, bottomFree, 0.3);
    if (res) place(res, top, bottomFree);
  };

  // ───── 표지 ─────
  if (slide.kind === "cover") {
    pill(slide.tag?.trim() || "이것만은 꼭!");
    const minVis = H * 0.4;
    const make = (s: number) => [
      titleBlock(slide.title, 132 * u, s),
      bodyBlock(slide.body, 42 * u, s, 26 * u * s),
    ];
    const res = fitStack(make, top, H - minVis - 40 * u, 0.5);
    const need = res?.need ?? 0;
    const gapB = 40 * u;
    const maxBoxH = (cw * 0.62) / CUT;
    const vis = Math.min(maxBoxH * PEEK, H - top - need - gapB);
    const left = H - top - need - gapB - vis; // 남는 자리는 제목 위아래로 나눔
    const ty = top + left * 0.45;
    if (res) place(res, ty, ty + need);
    const cutTop = H - vis;
    const cx = W / 2;
    if (cutout) {
      const boxH = vis / PEEK;
      const bw = boxH * CUT;
      // 누끼 양옆 스티커
      k.icon(
        "sticker-heart",
        "heart",
        cx - bw / 2 - 118 * u,
        cutTop + vis * 0.24,
        96 * u,
        C.pink,
        -12,
      );
      k.icon(
        "sticker-sparkle-l",
        "sparkle",
        cx - bw / 2 - 64 * u,
        cutTop + vis * 0.06,
        48 * u,
        C.white,
      );
      k.icon(
        "sticker-star",
        "star",
        cx + bw / 2 + 12 * u,
        cutTop + vis * 0.08,
        118 * u,
        C.star,
        12,
      );
      k.icon(
        "sticker-sparkle-r",
        "sparkle",
        cx + bw / 2 + 96 * u,
        cutTop + vis * 0.36,
        56 * u,
        C.white,
      );
      k.image("cutout", cutout, cx - bw / 2, cutTop, bw, boxH);
    } else {
      const src = photo ?? bg;
      const ph = vis - (H - fY) - 10 * u;
      if (src) {
        // 흰 테두리 사진 카드 + 모서리 스티커
        const pw = Math.min(cw * 0.9, ph * 1.5);
        const px = cx - pw / 2;
        const b = 14 * u;
        k.rect("photo-card", px, cutTop, pw, ph, C.white, {
          cornerRadius: k.r(40 * u),
          shadow: { color: "rgba(60,50,160,0.25)", blur: k.r(24 * u), y: k.r(8 * u) },
        });
        // 세트 사진(누끼 실패 때 원래 사진)은 "set-bg" 로 둬야 다시 그릴 때 찾는다
        k.image(photo ? "photo" : "set-bg", src, px + b, cutTop + b, pw - b * 2, ph - b * 2, {
          cornerRadius: k.r(30 * u),
        });
        k.icon("sticker-star", "star", px + pw - 84 * u, cutTop - 44 * u, 120 * u, C.star, 12);
        k.icon("sticker-heart", "heart", px - 36 * u, cutTop + ph - 90 * u, 96 * u, C.pink, -12);
      } else {
        // 사진이 없으면 큰 스티커 묶음
        const sz = Math.min(ph * 0.82, cw * 0.5);
        k.ellipse(
          "sticker-circle",
          cx - sz * 0.62,
          cutTop + (ph - sz * 1.24) / 2,
          sz * 1.24,
          sz * 1.24,
          "rgba(255,255,255,0.35)",
        );
        k.icon("sticker-star", "star", cx - sz / 2, cutTop + (ph - sz) / 2, sz, C.star, 8);
        k.icon("sticker-heart", "heart", cx + sz * 0.34, cutTop + ph * 0.05, sz * 0.36, C.pink, 14);
        k.icon(
          "sticker-sparkle",
          "sparkle",
          cx - sz * 0.72,
          cutTop + ph * 0.62,
          sz * 0.26,
          C.white,
        );
      }
    }
    footer();
    return { background: C.bg, layers: k.L };
  }

  // ───── 마무리 ─────
  if (slide.kind === "cta") {
    pill(slide.tag?.trim() || "예약·문의");
    flow((s) => [
      titleBlock(slide.title, 84 * u, s),
      bodyBlock(slide.body, 38 * u, s, 22 * u * s),
      cardBlock(s, 44 * u * s),
    ]);
    footer();
    return { background: C.bg, layers: k.L };
  }

  // ───── 내용 ─────
  pill(
    slide.tag?.trim() ||
      (slide.checklist ? "체크리스트" : `꿀팁 ${ORDINALS[Math.max(0, index - 1)] ?? ""}`.trim()),
  );
  flow((s) => {
    const hasBody = Boolean(slide.body.trim());
    return [
      titleBlock(slide.title, 86 * u, s),
      bodyBlock(slide.body, 38 * u, s, 26 * u * s),
      photo ? photoBlock(photo, s, 40 * u * s) : null,
      listBlock(s, (hasBody || photo ? 40 : 44) * u * s),
    ];
  });
  footer();
  return { background: C.bg, layers: k.L };
}

export const THEME: CardTheme = {
  id: "card_pastel",
  name: "파스텔 프레임",
  desc: "파스텔 단색에 흰 테두리 틀, 주인공 누끼가 쏙",
  compose,
};
