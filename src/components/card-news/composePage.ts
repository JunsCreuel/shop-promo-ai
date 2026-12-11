"use client";

import { FONTS, MOODS, contrast, type CardPage, type DeckStyle, type Part } from "./cardPage";
import { cover, gap, heightOf, roundRect, stack, wrap, type Block, type Ctx } from "./cardDraw";
import { frameOver, frameTop, frameUnder } from "./cardFrame";

/**
 * 카드뉴스 한 장을 코드로 그린다 (그림 AI 0원). 장마다 조각(parts)이 다르므로 정해진 칸이 없다:
 * 조각의 높이를 재서 들어가는 가장 큰 글씨를 고르고, 정한 자리(place)에 놓는다. 숫자는 1080 폭 기준 픽셀.
 */
export const CARD_W = 1080;
export const cardH = (aspect: "4:5" | "1:1") => (aspect === "4:5" ? 1350 : 1080);
const M = 88;
const MAX = CARD_W - M * 2;
const BLACK = "#1c1c1c";

type Ink = {
  fg: string;
  soft: string;
  em: string;
  mark: string;
  line: string;
  panel: string;
  panelFg: string;
  onPhoto: boolean;
};
type Pen = { g: Ctx; font: string; serif: boolean; ink: Ink; s: number };

function inkOf(page: CardPage, style: DeckStyle): { bg: string; ink: Ink } {
  const out = baseInk(page, style);
  // 부탁한 글씨 색은 그 바탕에서 읽힐 때만
  const text = style.colors?.text;
  return text && contrast(text, out.bg) >= 4.5 ? { ...out, ink: { ...out.ink, fg: text } } : out;
}

function baseInk(page: CardPage, style: DeckStyle): { bg: string; ink: Ink } {
  const { paper, deep, accent } = style.colors ?? MOODS[style.mood];
  const dark = {
    fg: "#fff",
    soft: "rgba(255,255,255,0.78)",
    em: accent,
    mark: "",
    line: "rgba(255,255,255,0.3)",
    panel: accent,
    panelFg: BLACK,
  };
  if (page.tone === "photo" && page.photo && page.photoAs !== "half")
    return { bg: deep, ink: { ...dark, onPhoto: true } };
  if (page.tone === "paper" || page.tone === "sheet")
    return {
      bg: paper,
      ink: {
        fg: BLACK,
        soft: "#5d5a55",
        em: deep,
        mark: accent,
        line: "rgba(0,0,0,0.16)",
        panel: deep,
        panelFg: "#fff",
        onPhoto: false,
      },
    };
  if (page.tone === "accent")
    return {
      bg: accent,
      ink: {
        fg: BLACK,
        soft: "rgba(0,0,0,0.68)",
        em: BLACK,
        mark: "#fff",
        line: "rgba(0,0,0,0.25)",
        panel: BLACK,
        panelFg: "#fff",
        onPhoto: false,
      },
    };
  return { bg: deep, ink: { ...dark, onPhoto: false } };
}

const weightOf = (p: Pen, w: number) => (p.serif ? (w >= 600 ? 700 : 400) : w);
const setFont = (p: Pen, px: number, w: number) => {
  p.g.font = `${weightOf(p, w)} ${Math.round(px)}px ${p.font}`;
};

/** lead = 적은 줄바꿈의 첫 줄만 이 굵기로 (굵은 말과 가는 말의 대비) */
type TextOpts = {
  x?: number;
  max?: number;
  px: number;
  w?: number;
  color?: string;
  lh?: number;
  align?: CanvasTextAlign;
  mark?: string;
  lead?: number;
};
/** 글 덩어리: 줄바꿈을 지키고, 한 낱말이 폭을 넘으면 그 글만 줄인다 */
function words(p: Pen, text: string, o: TextOpts): Block {
  const { g, ink } = p;
  const x = o.x ?? M;
  const max = o.max ?? MAX;
  const w = o.w ?? 500;
  let px = o.px;
  setFont(p, px, w);
  const widest = Math.max(1, ...text.split(/\s+/).map((t) => g.measureText(t).width));
  if (widest > max) px *= max / widest;
  setFont(p, px, w);
  const rows = text.split("\n").map((t) => wrap(g, t, max, 99));
  const lines = rows.flat();
  const lead = o.lead && rows.length > 1 ? rows[0].length : 0;
  const lh = px * (o.lh ?? 1.5);
  return {
    h: lines.length * lh,
    draw: (y) => {
      g.textAlign = o.align ?? "left";
      g.textBaseline = "alphabetic";
      lines.forEach((l, i) => {
        setFont(p, px, i < lead ? o.lead! : w);
        const base = y + i * lh + (lh - px) / 2 + px * 0.86;
        const at = o.mark && (o.align ?? "left") === "left" ? l.indexOf(o.mark) : -1;
        const mx = at >= 0 ? x + g.measureText(l.slice(0, at)).width : 0;
        const mw = at >= 0 ? g.measureText(o.mark!).width : 0;
        if (at >= 0 && ink.mark) {
          // 밝은 바탕: 형광펜으로 그은 자리
          g.fillStyle = ink.mark;
          g.fillRect(mx - px * 0.06, base - px * 0.16, mw + px * 0.12, px * 0.28);
        }
        g.fillStyle = o.color ?? ink.fg;
        g.fillText(l, x, base);
        if (at >= 0 && !ink.mark) {
          g.fillStyle = ink.em;
          g.fillText(o.mark!, mx, base);
        }
      });
    },
  };
}

/** 큰 말의 글씨 크기: 적은 줄바꿈 그대로 들어가거나(줄바꿈이 없으면 세 줄 안) 할 때까지 줄인다 */
function fitHead(p: Pen, text: string, px: number, min: number, w: number): number {
  const parts = text.split("\n");
  for (let n = px; n > min; n -= 4) {
    setFont(p, n, w);
    if (
      parts.reduce((sum, t) => sum + wrap(p.g, t, MAX, 99).length, 0) <=
      (parts.length > 1 ? parts.length : 3)
    )
      return n;
  }
  return min;
}

const rule = (p: Pen): Block => ({
  h: 2,
  draw: (y) => {
    p.g.fillStyle = p.ink.line;
    p.g.fillRect(M, y, MAX, 2);
  },
});

/** 사진 위 머리글: 강조색 알약 */
function chip(p: Pen, text: string, px: number): Block {
  const { g, ink } = p;
  setFont(p, px, 700);
  const w = Math.min(MAX, g.measureText(text).width + px * 1.5);
  const h = px * 1.8;
  const b = words(p, text, {
    x: M + px * 0.75,
    max: w - px * 1.4,
    px,
    w: 700,
    color: ink.panelFg,
    lh: 1.3,
  });
  return {
    h: h + px * 0.3,
    draw: (y) => {
      g.fillStyle = ink.panel;
      roundRect(g, M, y, w, h, h / 2);
      g.fill();
      stack([b], y + (h - b.h) / 2);
    },
  };
}

/** 왼쪽 표시 + 글 (+ 덧붙임) 한 줄 */
function marked(
  p: Pen,
  a: string,
  b: string,
  px: number,
  left: number,
  sign: (y: number, h: number) => void,
): Block {
  const blocks = [
    ...(a ? [words(p, a, { x: M + left, max: MAX - left, px, w: b ? 700 : 600, lh: 1.35 })] : []),
    ...(b
      ? [
          gap(px * 0.12),
          words(p, b, { x: M + left, max: MAX - left, px: px * 0.78, color: p.ink.soft, lh: 1.42 }),
        ]
      : []),
  ];
  const h = heightOf(blocks);
  return {
    h,
    draw: (y) => {
      sign(y, blocks[0].h);
      stack(blocks, y);
    },
  };
}

function stroke(p: Pen, px: number, points: [number, number][][]) {
  const { g } = p;
  g.strokeStyle = p.ink.em;
  g.lineWidth = px * 0.15;
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const line of points) {
    g.beginPath();
    line.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  }
}

/** 줄 묶음 (사이마다 가는 선) */
const ruled = (p: Pen, rows: Block[], pad: number): Block[] =>
  rows.flatMap((r, i) => [
    ...(i ? [rule(p)] : []),
    gap(i ? pad : 0),
    r,
    gap(i < rows.length - 1 ? pad : 0),
  ]);

/** 조각 글씨 크기 단계 (size). 큰 낱말은 폭을 꽉 채운 것이 보통이라 작게만 (BIG_SMALL) */
const PART_SCALE = { s: 0.78, m: 1, l: 1.22 } as const;
const BIG_SMALL = 0.62;

/** 조각 하나 → 그릴 덩어리들. solo = 그 장의 주인공이 이 조각뿐일 때 (더 크게) */
function partBlocks(pen: Pen, part: Part, solo: boolean, tall: boolean): Block[] {
  const p = part.kind === "big" ? pen : { ...pen, s: pen.s * PART_SCALE[part.size ?? "m"] };
  const { g, ink, s } = p;
  const { items } = part;
  switch (part.kind) {
    case "label":
      return [
        ink.onPhoto
          ? chip(p, part.text, 34 * s)
          : words(p, part.text, { px: 38 * s, w: 700, color: ink.em, lh: 1.3 }),
      ];
    case "title":
      return [
        words(p, part.text, {
          px: fitHead(p, part.text, (solo ? 148 : 100) * s, 76 * s, 800),
          w: 800,
          lh: p.serif ? 1.32 : 1.2,
          mark: part.sub || undefined,
          lead: ink.onPhoto && !part.sub && !p.serif ? 500 : undefined,
        }),
      ];
    case "text":
      return [words(p, part.text, { px: (solo ? 62 : 48) * s, lh: 1.62, color: ink.fg })];
    case "quote":
      return [
        {
          h: 92 * s,
          draw: (y) => {
            g.font = `700 ${Math.round(220 * s)}px ${FONTS.serif}`;
            g.textAlign = "left";
            g.fillStyle = ink.em;
            g.fillText("“", M - 10, y + 160 * s);
          },
        },
        words(p, part.text, {
          px: fitHead(p, part.text, (solo ? 96 : 72) * s, 60 * s, 700),
          w: 700,
          lh: 1.36,
        }),
        ...(part.sub ? [gap(22 * s), words(p, part.sub, { px: 40 * s, color: ink.soft })] : []),
      ];
    case "big": {
      setFont(p, 100, 800);
      const fit =
        (MAX / Math.max(1, g.measureText(part.text).width)) *
        97 *
        (part.size === "s" ? BIG_SMALL : 1); // 조금 작게: 딱 맞추면 반올림 때문에 두 줄로 나뉜다
      return [
        words(p, part.text, {
          px: Math.min(fit, (tall ? 400 : 300) * s),
          w: 800,
          color: ink.em,
          lh: 1.08,
        }),
        ...(part.sub ? [gap(34 * s), words(p, part.sub, { px: 54 * s, w: 600, lh: 1.42 })] : []),
      ];
    }
    case "list":
    case "avoid": {
      const px = (items.length < 4 ? 56 : 48) * s;
      return ruled(
        p,
        items.map((it) =>
          marked(p, it.a, it.b, px, px * 1.5, (y, h) => {
            const c = y + Math.min(h, px * 1.35) / 2;
            const u = px / 42;
            if (part.kind === "avoid")
              stroke(p, px, [
                [
                  [M + 6 * u, c - 13 * u],
                  [M + 32 * u, c + 13 * u],
                ],
                [
                  [M + 32 * u, c - 13 * u],
                  [M + 6 * u, c + 13 * u],
                ],
              ]);
            else
              stroke(p, px, [
                [
                  [M + 3 * u, c],
                  [M + 15 * u, c + 12 * u],
                  [M + 37 * u, c - 14 * u],
                ],
              ]);
          }),
        ),
        30 * s,
      );
    }
    case "steps": {
      const px = (items.length < 4 ? 56 : 48) * s;
      return items.flatMap((it, i) => [
        ...(i ? [gap(44 * s)] : []),
        marked(p, it.a, it.b, px, px * 1.9, (y) => {
          setFont(p, px * 1.5, 800);
          g.textAlign = "left";
          g.fillStyle = ink.em;
          g.fillText(String(i + 1), M, y + px * 1.22);
        }),
      ]);
    }
    case "facts": {
      const px = (items.length < 4 ? 54 : 46) * s;
      return [
        rule(p),
        ...items.flatMap((it) => {
          const b = words(p, it.b, { x: M + 230 * s, max: MAX - 230 * s, px, w: 600, lh: 1.35 });
          return [
            gap(26 * s),
            {
              h: b.h,
              draw: (y: number) => (
                stack(
                  [words(p, it.a, { px: px * 0.78, w: 700, color: ink.em, lh: 1.35 * (1 / 0.78) })],
                  y,
                ),
                stack([b], y)
              ),
            },
            gap(26 * s),
            rule(p),
          ];
        }),
      ];
    }
    case "pair": {
      // 맞대어 보이기: 하나는 채운 판, 하나는 테두리 판
      const pad = 44 * s;
      const inner = MAX - pad * 2;
      const body = items.map((it, i) => {
        const color = i ? ink.fg : ink.panelFg;
        return [
          words(p, it.a, { x: M + pad, max: inner, px: 44 * s, w: 700, color, lh: 1.3 }),
          gap(14 * s),
          words(p, it.b, { x: M + pad, max: inner, px: 58 * s, w: 700, color, lh: 1.36 }),
        ];
      });
      const h = Math.max(...body.map(heightOf)) + pad * 2;
      return body.flatMap((b, i): Block[] => [
        ...(i ? [gap(24 * s)] : []),
        {
          h,
          draw: (y) => {
            roundRect(g, M, y, MAX, h, 28);
            if (i) {
              g.strokeStyle = ink.fg;
              g.lineWidth = 4;
              g.stroke();
            } else {
              g.fillStyle = ink.panel;
              g.fill();
            }
            stack(b, y + (h - heightOf(b)) / 2);
          },
        },
      ]);
    }
    case "chat": {
      const px = (solo && items.length < 5 ? 62 : 48) * s;
      const pad = 34 * s;
      // 오른쪽 말풍선 = "나", 없으면 두 번째로 말한 사람 (묻는 사람 왼쪽 · 답하는 사람 오른쪽)
      const me = items.some((it) => it.a === "나")
        ? "나"
        : (items.find((it) => it.a !== items[0].a)?.a ?? "나");
      return items.flatMap((it, i): Block[] => {
        const mine = it.a === me;
        const w = MAX * 0.8;
        setFont(p, px, 600);
        const lines = it.b.split("\n").flatMap((t) => wrap(g, t, w - pad * 2, 99));
        const tw = Math.max(...lines.map((l) => g.measureText(l).width)) + pad * 2;
        const x = mine ? M + MAX - tw : M;
        const b = words(p, lines.join("\n"), {
          x: x + pad,
          max: tw - pad * 2 + 2,
          px,
          w: 600,
          color: mine ? ink.panelFg : BLACK,
          lh: 1.42,
        });
        const name = !mine && it.a && items[i - 1]?.a !== it.a ? it.a : "";
        const h = b.h + pad * 1.5;
        return [
          ...(i ? [gap(26 * s)] : []),
          ...(name ? [words(p, name, { px: 34 * s, w: 600, color: ink.soft }), gap(6 * s)] : []),
          {
            h,
            draw: (y) => {
              g.fillStyle = mine ? ink.panel : "#fff";
              roundRect(g, x, y, tw, h, 36);
              g.fill();
              stack([b], y + (h - b.h) / 2);
            },
          },
        ];
      });
    }
  }
}

const HEAD = new Set<Part["kind"]>(["label", "title"]);

/** 조각들을 한 덩어리로 (조각 사이 여백) — spread 면 머리(머리글 · 큰 말)와 나머지를 나눈다 */
function layout(p: Pen, page: CardPage, tall: boolean): { head: Block[]; rest: Block[] } {
  const main = page.parts.filter((x) => x.kind !== "label").length;
  const all = page.parts.map((part) => ({ part, blocks: partBlocks(p, part, main === 1, tall) }));
  const join = (xs: typeof all) =>
    xs.flatMap((x, i) => [
      ...(i
        ? [gap((xs[i - 1].part.kind === "label" ? (x.part.kind === "quote" ? 52 : 20) : 48) * p.s)]
        : []),
      ...x.blocks,
    ]);
  const cut =
    page.place === "spread" || (page.photo && page.photoAs === "inset")
      ? all.findIndex((x) => !HEAD.has(x.part.kind))
      : 0;
  return cut > 0
    ? { head: join(all.slice(0, cut)), rest: join(all.slice(cut)) }
    : { head: [], rest: join(all) };
}

const SIZES = [1.22, 1.1, 1, 0.92, 0.84, 0.76, 0.68, 0.6, 0.52];

export async function loadDeckFonts(style: DeckStyle): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  const all = [FONTS[style.font], FONTS.serif];
  await Promise.all(
    all.flatMap((f) =>
      [400, 500, 600, 700, 800].map((w) =>
        document.fonts.load(`${w} 40px ${f}`, "가A1“").catch(() => null),
      ),
    ),
  );
}

/** 캔버스에 한 장 그리기 (photo = 이 장의 사진, sample = 분위기 사진이면 "예시 이미지" 표시, index · total = 몇 번째 장인지) */
export function drawCard(
  c: HTMLCanvasElement,
  page: CardPage,
  style: DeckStyle,
  o: {
    aspect: "4:5" | "1:1";
    photo?: HTMLImageElement | null;
    sample?: boolean;
    index?: number;
    total?: number;
  },
): void {
  const W = CARD_W;
  const H = cardH(o.aspect);
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const photo = o.photo ?? null;
  const shown: CardPage = photo
    ? { ...page, photo: page.photo || 1 }
    : { ...page, photo: 0, tone: page.tone === "photo" ? "deep" : page.tone };
  const full = Boolean(photo) && shown.tone === "photo" && shown.photoAs === "full";
  const inset = Boolean(photo) && shown.photoAs === "inset";
  const half = Boolean(photo) && !full && !inset;
  const pal = style.colors ?? MOODS[style.mood];
  const { frame } = style;
  const { bg, ink } = inkOf(shown, style);
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // 창 화면은 창이 곧 종이 한 장
  if (shown.tone === "sheet" && frame !== "window") {
    g.fillStyle = pal.deep;
    g.fillRect(0, 0, W, H);
    g.fillStyle = bg;
    roundRect(g, 40, 40, W - 80, H - 80, 36);
    g.fill();
  }
  const at = frame
    ? ({
        g,
        W,
        H,
        frame,
        tone: shown.tone,
        pal,
        bg,
        font: FONTS[style.font],
        index: o.index ?? 0,
        total: o.total ?? 0,
        photo: full ? "full" : half ? "half" : inset ? "inset" : "none",
      } as const)
    : null;
  if (at) frameUnder(at);

  // 사진과 글이 화면을 나누는 장은 글에 필요한 만큼 주고 남는 자리를 사진이 채운다
  const T = frameTop(frame, M);
  const room = (half ? H * 0.58 : inset ? H * 0.5 : H) - T - M + (half ? 24 : 0);
  let pen: Pen = { g, font: FONTS[style.font], serif: style.font === "serif", ink, s: 1 };
  let parts = layout(pen, shown, H > W);
  for (const s of SIZES) {
    pen = { ...pen, s };
    parts = layout(pen, shown, H > W);
    if (heightOf(parts.head) + heightOf(parts.rest) + (parts.head.length ? 56 * s : 0) <= room)
      break;
  }
  const headH = heightOf(parts.head);
  const restH = heightOf(parts.rest);

  // 1) 사진 → 2) 배경 처리의 틀 → 3) 글
  let write: () => void;
  let cut: { y: number; photoBelow: boolean } | undefined;
  if (full) {
    cover(g, photo!, 0, 0, W, H);
    // 글이 놓이는 쪽만 어둡게 (글이 없으면 사진 그대로)
    const fade = (from: number, to: number, a: number) => {
      const gr = g.createLinearGradient(0, from, 0, to);
      gr.addColorStop(0, `rgba(0,0,0,${a})`);
      gr.addColorStop(0.55, `rgba(0,0,0,${a * 0.78})`);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(0, Math.min(from, to), W, Math.abs(to - from));
    };
    const reach = (h: number) => Math.min(H, (h + T) * 1.7);
    if (shown.parts.length) {
      if (shown.place === "middle") {
        g.fillStyle = "rgba(0,0,0,0.46)";
        g.fillRect(0, 0, W, H);
      } else if (shown.place === "top") fade(0, reach(restH), 0.74);
      else {
        fade(H, H - reach(restH), 0.8);
        if (headH) fade(0, reach(headH), 0.7);
      }
    }
  }
  if (inset) {
    if (shown.tone === "photo") backdrop(g, photo!, W, H);
    // 글 위아래를 뺀 자리에 글과 같은 폭으로 (머리글이 없으면 사진이 맨 위)
    const top = T + headH + (headH ? 48 : 0);
    const left = H - M - restH - (restH ? 48 : 0) - top;
    const ph = Math.min(
      left,
      Math.max((MAX * photo!.naturalHeight) / photo!.naturalWidth, MAX * 0.6),
    );
    const py = top + (left - ph) / 2;
    cover2(g, photo!, M, py, MAX, ph);
    write = () => {
      stack(parts.head, T + (left - ph) / 2);
      stack(parts.rest, py + ph + (restH ? 48 : 0));
    };
  } else if (half) {
    const below = shown.place === "top";
    const textH = headH + restH + (headH ? 40 : 0) + (below ? T : M) + M - 24;
    const ph = H - textH;
    cover2(g, photo!, 0, below ? textH : 0, W, ph);
    cut = { y: below ? textH : ph, photoBelow: below };
    write = () =>
      stack([...parts.head, ...(headH ? [gap(40)] : []), ...parts.rest], (below ? T : ph + M) - 12);
  } else if (parts.head.length) {
    write = () => {
      stack(parts.head, T);
      stack(parts.rest, H - M - restH);
    };
  } else {
    // 사진 없이 글이 반도 안 되는 장을 위에 두면 아래가 텅 비므로 가운데로
    const sparse = !full && restH < H * 0.5 && shown.place !== "bottom";
    write = () =>
      stack(
        parts.rest,
        shown.place === "middle" || sparse
          ? (T + H - M - restH) / 2
          : shown.place === "top" || shown.place === "spread"
            ? T
            : H - M - restH,
      );
  }
  if (at) frameOver({ ...at, cut });
  write();

  if (o.sample) {
    g.fillStyle = "rgba(255,255,255,0.75)";
    g.font = `500 22px ${FONTS.gothic}`;
    g.textAlign = "right";
    g.fillText("예시 이미지", W - 36, frame === "window" ? H - 52 : 48);
  }
}

/** 같은 사진을 흐리고 어둡게 깐 바탕 (작게 그렸다가 늘려 흐리게 — 사파리는 캔버스 filter 가 없음) */
function backdrop(g: Ctx, img: HTMLImageElement, W: number, H: number) {
  let from: HTMLCanvasElement | null = null;
  for (const w of [96, 24]) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = Math.round((w * H) / W);
    const t = c.getContext("2d")!;
    t.imageSmoothingQuality = "high";
    if (from) t.drawImage(from, 0, 0, c.width, c.height);
    else cover(t, img, 0, 0, c.width, c.height);
    from = c;
  }
  g.imageSmoothingQuality = "high";
  g.drawImage(from!, 0, 0, W, H);
  g.fillStyle = "rgba(0,0,0,0.52)";
  g.fillRect(0, 0, W, H);
}

/** 자른 칸 안에 사진 채우기 */
function cover2(g: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  cover(g, img, x, y, w, h);
  g.restore();
}
