import { isRow, type CardLookId, type CardPalette } from "./cardNewsShape";
import { chip, font, gap, heightOf, isTag, para, roundRect, stack, type Block, type Ctx } from "./cardDraw";

/**
 * 사진 없는 카드 = 글자가 주인공 (2026-12-04 대표 "카드뉴스 품질 확인도 진행해" — 예전엔 사진 카드에서 사진만 빠져 빈 바탕이었음).
 * 한 벌이 하나로 보이게: 표지 · 요약 · 마무리 = 짙은 바탕에 흰 글, 안쪽 장 = 밝은 종이 바탕에 검은 글. 색은 분야마다 한 벌(CardPalette).
 */
export const PAPER = "#f5f1ea";
export const INK = "#1f1f1f";
const LINE = "rgba(31,31,31,0.16)";
const M = 84;

const rule = (g: Ctx, W: number, color = LINE): Block => ({
  h: 2,
  draw: (y) => {
    g.fillStyle = color;
    g.fillRect(M, y, W - M * 2, 2);
  },
});

/** 체크 + 글 한 줄 */
export function checkRow(g: Ctx, text: string, x: number, max: number, color: string, px = 42, h = 78): Block {
  const s = px / 42;
  const body = para(g, text, { x: x + 66 * s, max: max - 66 * s, sizes: [px, px - 6], color: INK, lh: 1.35 });
  const hh = Math.max(h, body.h + 26);
  return {
    h: hh,
    draw: (y) => {
      const cy = y + hh / 2;
      g.strokeStyle = color;
      g.lineWidth = 7 * s;
      g.lineCap = "round";
      g.lineJoin = "round";
      g.beginPath();
      g.moveTo(x + 4 * s, cy);
      g.lineTo(x + 17 * s, cy + 13 * s);
      g.lineTo(x + 40 * s, cy - 15 * s);
      g.stroke();
      stack([body], cy - body.h / 2);
    },
  };
}

/** "이름 · 이름표 줄…"을 이름마다 묶는다 (두 곳 비교) */
export function groupRows(lines: string[]): { name: string; rows: string[] }[] {
  const groups: { name: string; rows: string[] }[] = [];
  for (const t of lines) {
    if (isRow(t) && groups.length) groups[groups.length - 1].rows.push(t);
    else groups.push({ name: t, rows: [] });
  }
  return groups;
}

/** 요약 · 마무리 (사진이 있으면 어둡게 깐 위에, 없으면 짙은 바탕 위에 같은 글) */
export function drawEnd(g: Ctx, W: number, H: number, look: CardLookId, texts: string[], accent: string) {
  const [t0 = "", t1 = "", ...rest] = texts;
  const max = W - M * 2;
  const white = "#fff";
  const center = { x: W / 2, max, align: "center" as const };
  if (look === "cnsummary") {
    const save = rest.length ? rest[rest.length - 1] : "";
    const lines = [t1, ...rest.slice(0, -1)].filter(Boolean).map((l) => l.replace(/^\d+[.)]\s*/, ""));
    const rows = lines.flatMap((l, i): Block[] => {
      const b = para(g, l, { x: M + 84, max: max - 84, sizes: [48, 42], weight: 600, color: white, lh: 1.3 });
      const h = Math.max(108, b.h + 44);
      return [
        rule(g, W, "rgba(255,255,255,0.28)"),
        {
          h,
          draw: (y) => {
            font(g, 48, 800);
            g.fillStyle = "#f2c96b";
            g.textAlign = "left";
            g.fillText(String(i + 1), M + 4, y + h / 2 + 17);
            stack([b], y + (h - b.h) / 2);
          },
        },
      ];
    });
    const blocks = [para(g, t0, { x: M, max, sizes: [88, 76, 66], weight: 800, color: white, lh: 1.2 }), gap(44), ...rows, ...(save ? [rule(g, W, "rgba(255,255,255,0.28)"), gap(44), para(g, save, { x: M, max, sizes: [40, 36], weight: 600, color: "#f2c96b" })] : [])];
    stack(blocks, Math.max(90, (H - heightOf(blocks)) / 2));
    return;
  }
  // cnclose = [칩, 제목, 권유, 계정] · cnshop = [계정, 권유]
  const shop = look === "cnshop";
  const [big, cta, account] = shop ? [t0, t1, ""] : [t1, rest.find((r) => !r.startsWith("@")) ?? "", rest.find((r) => r.startsWith("@")) ?? rest[1] ?? ""];
  const blocks: Block[] = [
    ...(shop || !t0 ? [] : [{ h: 64, draw: (y: number) => void chip(g, t0, W / 2, y, 1, accent, "center") }, gap(40)]),
    para(g, big, { ...center, sizes: shop ? [80, 68, 56] : [100, 88, 74], lines: 3, weight: 800, color: white, lh: 1.2 }),
    ...(cta ? [gap(32), para(g, cta, { ...center, sizes: [42, 38], weight: 600, color: white })] : []),
  ];
  stack(blocks, (H - heightOf(blocks)) / 2 - (account ? 30 : 0));
  if (account && account !== cta) stack([para(g, account, { ...center, sizes: [38], lines: 1, weight: 600, color: "rgba(255,255,255,0.85)" })], H - 150);
}

export function drawTypeCard(g: Ctx, W: number, H: number, look: CardLookId, texts: string[], { accent, deep }: CardPalette) {
  const max = W - M * 2;
  const [t0 = "", t1 = "", ...rest] = texts;
  const white = "#fff";
  const end = look === "cncover" || look === "cnbigcover" || look === "cnsummary" || look === "cnclose" || look === "cnshop";
  g.fillStyle = end ? deep : PAPER;
  g.fillRect(0, 0, W, H);
  if (look === "cnsummary" || look === "cnclose" || look === "cnshop") return drawEnd(g, W, H, look, texts, accent);

  if (end) {
    // 표지: 큰 제목이 주인공, 아래에 부제 · 해시태그
    const big = look === "cnbigcover";
    const head = big ? t1 : t0;
    const others = (big ? rest : [t1, ...rest]).filter(Boolean);
    const sub = others.filter((t) => !isTag(t));
    const tags = others.filter(isTag);
    if (big && t0) chip(g, t0, M, 96, 1, accent);
    const foot: Block[] = [
      ...(sub[0] ? [para(g, sub[0], { x: M, max, sizes: [46, 40], weight: 600, color: white }), gap(22)] : []),
      rule(g, W, "rgba(255,255,255,0.35)"),
      ...(tags[0] ? [gap(24), para(g, tags.join(" "), { x: M, max, sizes: [36, 32], lines: 1, color: "rgba(255,255,255,0.8)" })] : []),
    ];
    const footTop = H - 96 - heightOf(foot);
    stack(foot, footTop);
    const title = para(g, head, { x: M, max, sizes: H > W ? [184, 168, 148, 132, 116, 100, 88, 76] : [140, 124, 108, 94, 82, 72], lines: 3, weight: 800, color: white, lh: 1.16 });
    const top = big ? 210 : 96;
    stack([title], Math.min(top + 40, Math.max(top, footTop - title.h - 60)));
    return;
  }

  if (look === "cninner" || look === "cntext" || look === "cnlist") {
    // 안쪽 장: 큰 번호 + 소제목 → 내용 → (팁)
    const [, num = "", head = t0] = /^(\d{1,2})\.\s*(.*)$/.exec(t0) ?? [];
    const tip = rest.length && rest[rest.length - 1].startsWith("팁") ? rest[rest.length - 1].replace(/^팁\s*:?\s*/, "") : "";
    const items = [t1, ...rest].filter((t) => t && !(tip && t.startsWith("팁")));
    let y = stack(
      [...(num ? [para(g, num, { x: M, max, sizes: [H > W ? 150 : 110], lines: 1, weight: 800, color: deep, lh: 1.05 })] : []), para(g, head, { x: M, max, sizes: [84, 74, 64], weight: 800, color: INK, lh: 1.2 })],
      H > W ? 90 : 70,
    );
    const tipBlock = tip ? para(g, tip, { x: M + 40, max: max - 80, sizes: [42, 38], weight: 600, color: white, lh: 1.35 }) : null;
    const floor = H - 90 - (tipBlock ? tipBlock.h + 124 : 0);
    y += 40;
    // 들어가는 가장 큰 글씨로, 제목은 위 · 내용은 아래에 붙인다 (예전엔 작은 글이 위에 몰려 아래 절반이 비었음)
    const body = (px: number): Block[] =>
      items.flatMap((it) => {
        if (look === "cnlist") return [rule(g, W), checkRow(g, it, M, max, deep, px, px * 2.5)];
        const b = para(g, it, { x: M, max, sizes: [px], lines: 4, color: INK, lh: 1.42 });
        return [rule(g, W), gap(px * 0.6), b, gap(px * 0.6)];
      });
    const sizes = [...(items.length < 3 ? [84, 74] : []), 64, 58, 52, 46, 42, 38];
    const px = sizes.find((s) => heightOf(body(s)) <= floor - y) ?? 38;
    const blocks = [...body(px), ...(tip ? [] : [rule(g, W)])];
    stack(blocks, Math.max(y, floor - heightOf(blocks)));
    if (tipBlock) {
      const h = tipBlock.h + 96;
      const ty = H - 84 - h;
      g.fillStyle = deep;
      roundRect(g, M, ty, max, h, 20);
      g.fill();
      stack([para(g, "팁", { x: M + 40, max, sizes: [32], lines: 1, weight: 700, color: "#f2c96b", lh: 1.2 }), gap(6), tipBlock], ty + 24);
    }
    return;
  }

  // 이름표 줄 · 두 곳 비교 · 참여 이벤트: 칩 + 큰 이름 → 표
  chip(g, t0, M, 90, 1, deep);
  const y = stack([para(g, t1, { x: M, max, sizes: H > W ? [112, 98, 84, 72] : [92, 80, 68], weight: 800, color: INK, lh: 1.18 })], 190);
  const table = (rows: string[], h: number, px = 48) =>
    rows.flatMap((r): Block[] => {
      const [label, ...v] = r.trim().split(/\s+/);
      const b = para(g, v.join(" "), { x: M + 210, max: max - 210, sizes: [px, 48, 42, 38], weight: 600, color: INK, lh: 1.3 });
      const hh = Math.max(h, b.h + 40);
      return [rule(g, W), { h: hh, draw: (yy) => (stack([para(g, label, { x: M, max: 200, sizes: [40], lines: 1, weight: 700, color: deep, lh: 1.3 })], yy + (hh - 52) / 2), stack([b], yy + (hh - b.h) / 2)) }];
    });
  if (look === "cnspot") {
    const rows = rest.filter(isRow);
    const sub = rest.find((t) => !isRow(t));
    if (!rows.length) {
      // 이름과 한 줄뿐인 장: 한 줄을 아래에 크게
      const line = sub ? [rule(g, W), gap(44), para(g, sub, { x: M, max, sizes: [84, 72, 60], color: INK, lh: 1.35 })] : [];
      stack(line, H - 96 - heightOf(line));
      return;
    }
    const yy = sub ? stack([gap(10), para(g, sub, { x: M, max, sizes: [50, 44], weight: 500, color: INK })], y) : y;
    const blocks = [...(rows.length < 3 ? table(rows, 156, 72) : table(rows, 124)), rule(g, W)];
    stack(blocks, Math.max(yy + 50, H - 96 - heightOf(blocks)));
    return;
  }
  if (look === "cnduo") {
    const groups = groupRows(rest).slice(0, 2);
    const h = (H - 84 - (y + 40) - 28) / 2;
    groups.forEach((grp, i) => {
      const top = y + 40 + i * (h + 28);
      g.fillStyle = i ? white : deep;
      roundRect(g, M, top, max, h, 24);
      g.fill();
      const color = i ? INK : white;
      const blocks = [para(g, grp.name, { x: M + 44, max: max - 88, sizes: [64, 56, 48], lines: 1, weight: 800, color, lh: 1.25 }), gap(14), ...grp.rows.slice(0, 2).map((r) => para(g, r.trim().split(/\s+/).slice(1).join(" "), { x: M + 44, max: max - 88, sizes: [52, 46, 40], color, lh: 1.4 }))];
      stack(blocks, top + (h - heightOf(blocks)) / 2);
    });
    return;
  }
  const prize = rest.filter((t) => t.trim().startsWith("경품"));
  const steps = rest.filter((t) => !t.trim().startsWith("경품"));
  stack([gap(40), ...steps.flatMap((st) => [rule(g, W), gap(26), para(g, st, { x: M, max, sizes: [48, 42], weight: 600, color: INK }), gap(26)])], y);
  if (prize[0]) {
    const blocks = [...table(prize, 130), rule(g, W)];
    stack(blocks, H - 96 - heightOf(blocks));
  }
}
