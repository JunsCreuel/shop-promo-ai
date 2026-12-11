/**
 * 카드뉴스 한 장 = 조각(parts)의 조합. 화면 · 서버가 같이 쓴다.
 * 2026-12-04 대표 "제목 내용 내용 내용 이게 정해져 있는 느낌 · 사용자가 에이전트랑 소통하면서 어떤 내용을 원하는지를 인지해서 결과를 나타내주는":
 * 분야마다 정해 둔 질문 · 장 순서 · 짜임(cardNewsShape)을 쓰지 않고, 대화에서 알아들은 이야기에 맞춰 장마다 조각을 고른다.
 */
export const PART_KINDS = [
  "label",
  "title",
  "text",
  "quote",
  "big",
  "list",
  "steps",
  "avoid",
  "pair",
  "facts",
  "chat",
] as const;
export type PartKind = (typeof PART_KINDS)[number];
export type Item = { a: string; b: string };
/** 조각 글씨 크기 단계 (2026-12-07 대표 "글자 폰트가 큰 게 마음에 안 들어 하면 에이전트가 고쳐 줄 수 있냐" → "둘 다 손봐줘"). 없으면 m */
export const PART_SIZES = ["s", "m", "l"] as const;
export type PartSize = (typeof PART_SIZES)[number];
/** text · sub · items 가운데 쓰는 칸은 조각마다 다르다 (PART_LABEL 옆 설명) */
export type Part = { kind: PartKind; text: string; sub: string; items: Item[]; size?: PartSize };

/** sheet = 짙은 바탕 위 종이 한 장 (2026-12-04 레퍼런스 세트 v2) */
export const TONES = ["photo", "paper", "deep", "accent", "sheet"] as const;
export const PLACES = ["top", "middle", "bottom", "spread"] as const;
/** inset = 액자처럼 가운데 놓은 사진, 글은 위아래 (tone photo 면 뒤에 같은 사진을 흐리게) */
export const PHOTO_AS = ["full", "half", "inset"] as const;
/** photo = 올린 사진 번호 (1부터, 0 = 사진 없음). scene = 분위기 사진 장면 (실제 장소 · 가게 · 제품 이야기면 빈 글) */
export type CardPage = {
  tone: (typeof TONES)[number];
  photo: number;
  photoAs: (typeof PHOTO_AS)[number];
  place: (typeof PLACES)[number];
  parts: Part[];
  scene: string;
};

/** 한 벌의 색: 종이 · 짙은 바탕 · 강조 바탕 (강조 바탕 위 글은 검정) */
export const MOODS = {
  night: { paper: "#f3f1ec", deep: "#17233c", accent: "#f4b942" },
  forest: { paper: "#f1efe6", deep: "#1f4a3f", accent: "#c8dc6a" },
  clay: { paper: "#f8efe5", deep: "#6b2a1a", accent: "#f2a65a" },
  plum: { paper: "#f7eff1", deep: "#472338", accent: "#f3a8bb" },
  sky: { paper: "#eef3f9", deep: "#1b4b86", accent: "#8fd0f5" },
  butter: { paper: "#fff6d8", deep: "#2c2a25", accent: "#ffd23f" },
  mono: { paper: "#f2f2f0", deep: "#161616", accent: "#ff7a52" },
  mint: { paper: "#ebf5f0", deep: "#0f4f43", accent: "#9be3c4" },
} as const;
export type Mood = keyof typeof MOODS;
export const MOOD_IDS = Object.keys(MOODS) as [Mood, ...Mood[]];
/** 한 벌의 글꼴: 또렷한 고딕 · 이야기 글 같은 부리 · 둥글고 친근한 네오 */
export const FONTS = {
  gothic: '"Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif',
  serif: '"MaruBuri", "Noto Serif KR", serif',
  neo: '"NanumSquareNeo", "Pretendard Variable", sans-serif',
} as const;
export type CardFont = keyof typeof FONTS;
export const FONT_IDS = Object.keys(FONTS) as [CardFont, ...CardFont[]];
/** 부탁한 색 (2026-12-04 대표 "요청한 디자인이 출력되게"). text = 큰 글씨 색 (빈 글이면 검정 · 흰색) */
export type Colors = { paper: string; deep: string; accent: string; text: string };
/**
 * 한 벌의 배경 처리 — 모든 장이 같은 것을 쓴다 (2026-12-07 대표 "배경 너무 밤티스러우니 디자인 있는거로", 레퍼런스 세트 v2 의 시리즈 규칙).
 * grid = 모눈 노트, window = 창 화면, tape = 테이프로 붙인 메모, torn = 찢은 종이, ghost = 큰 쪽 번호. 그리기 = cardFrame.ts (그림 AI 0원)
 */
export const FRAMES = ["grid", "window", "tape", "torn", "ghost"] as const;
export type Frame = (typeof FRAMES)[number];
/** frame 이 없으면 예전처럼 단색 바탕 (2026-12-07 전에 만든 카드) */
export type DeckStyle = { mood: Mood; font: CardFont; frame?: Frame; colors?: Colors };

const HEX = /^#[0-9a-fA-F]{6}$/;
const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const lum = (c: string) => {
  const [r, g, b] = rgb(c).map((v) =>
    v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** 두 색의 대비 (1~21, 글은 4.5 부터 읽힘) */
export const contrast = (a: string, b: string) =>
  (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
/** 그 위 글(on)이 읽힐 때까지만 to 쪽으로 섞는다 */
function readable(c: string, on: string, min: number, to: string): string {
  let out = c;
  for (let t = 1; t <= 20 && contrast(out, on) < min; t++)
    out = `#${rgb(c)
      .map((v, i) =>
        Math.round(v + ((rgb(to)[i] - v) * t) / 20)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")}`;
  return out;
}
/** 부탁한 색을 그대로 쓰되 글이 읽히게 밝기만 맞춘다 (색이 아니면 없음) */
export function tidyColors(c: Colors): Colors | undefined {
  if (![c.paper, c.deep, c.accent].every((v) => HEX.test(v))) return undefined;
  return {
    paper: readable(c.paper, "#1c1c1c", 8, "#ffffff"),
    deep: readable(c.deep, "#ffffff", 4.5, "#000000"),
    accent: readable(c.accent, "#1c1c1c", 5, "#ffffff"),
    text: HEX.test(c.text) ? c.text : "",
  };
}
/** 고르기 전에 보여 주는 첫 장 하나. way = 이야기를 풀어 가는 방식 (고른 뒤 나머지 장이 따름) */
export type Look = { way: string; style: DeckStyle; page: CardPage };
export const LOOKS_MAX = 3;
/** 첫 장 시안끼리 배경 처리가 겹치면 아직 안 쓴 것으로 바꾼다 */
export function apartFrames(looks: readonly Look[]): Look[] {
  const used = new Set<Frame>();
  return looks.map((l) => {
    const want = l.style.frame ?? FRAMES[0];
    const frame = used.has(want) ? (FRAMES.find((f) => !used.has(f)) ?? want) : want;
    used.add(frame);
    return frame === l.style.frame ? l : { ...l, style: { ...l.style, frame } };
  });
}

export const PAGES_MAX = 10;
export const PHOTOS_MAX = 12;
export const TEXT_MAX = 160;

export const numbersIn = (t: string) =>
  (t.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/[.,]/g, ""));
/** 말하지 않은 숫자가 든 글인지 (순서 · 개수 1~10 은 괜찮음) */
export const strayNumber = (t: string, known: ReadonlySet<string>) =>
  numbersIn(t).some((n) => !known.has(n) && !(n.length <= 2 && Number(n) >= 1 && Number(n) <= 10));

const USES_ITEMS: readonly PartKind[] = ["list", "steps", "avoid", "pair", "facts", "chat"];
export const usesItems = (k: PartKind) => USES_ITEMS.includes(k);
/** 부제 칸을 쓰는 조각 (title = 강조할 낱말, quote = 누가, big = 풀이) */
export const usesSub = (k: PartKind) => k === "title" || k === "quote" || k === "big";
const tidy = (t: string) =>
  t
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim()
    .slice(0, TEXT_MAX);

/** 글 AI 가 준 장을 그릴 수 있는 꼴로: 말하지 않은 숫자가 든 글 · 빈 조각 · 빈 장을 빼고, 없는 사진 번호는 0 으로 */
export function cleanPages(
  pages: readonly CardPage[],
  known: ReadonlySet<string>,
  photos: number,
  now: readonly CardPage[] = [],
): CardPage[] {
  // 사진 하나는 한 장에만 (사용자가 직접 두 장에 넣어 둔 사진은 그대로)
  const used = new Set<number>();
  const again = (n: number) => used.has(n) && now.filter((p) => p.photo === n).length < 2;
  const ok = (t: string) => !strayNumber(t, known);
  return pages
    .map((p): CardPage => {
      const photo = p.photo >= 1 && p.photo <= photos && !again(p.photo) ? p.photo : 0;
      used.add(photo);
      const parts = p.parts
        .map((x): Part => {
          const text = tidy(x.text);
          const sub = usesSub(x.kind) ? tidy(x.sub) : "";
          const items = usesItems(x.kind)
            ? x.items
                .map((i) => ({ a: tidy(i.a), b: tidy(i.b) }))
                .filter((i) => (i.a || i.b) && ok(`${i.a} ${i.b}`))
            : [];
          const size = x.size && x.size !== "m" ? { size: x.size } : {};
          return {
            kind: x.kind,
            text: usesItems(x.kind) ? "" : ok(text) ? text : "",
            sub: ok(sub) ? sub : "",
            items: items.slice(0, x.kind === "pair" ? 2 : 6),
            ...size,
          };
        })
        .filter((x) =>
          usesItems(x.kind) ? x.items.length > (x.kind === "pair" ? 1 : 0) : Boolean(x.text),
        );
      return {
        ...p,
        photo,
        tone: p.tone === "photo" && !photo ? "deep" : p.tone,
        parts: parts.slice(0, 5),
      };
    })
    .filter((p) => p.parts.length > 0 || p.photo > 0)
    .slice(0, PAGES_MAX);
}

/** 마지막 장이 앞에서 다 한 말을 다시 모은 장인지 (낱말이 모두 앞 장에 있음) */
export function isRecap(pages: readonly CardPage[]): boolean {
  if (pages.length < 4) return false;
  const before = pages.slice(0, -1).map(pageText).join(" ");
  const words = pageText(pages[pages.length - 1]).match(/[가-힣A-Za-z0-9]{2,}/g) ?? [];
  return words.length > 2 && words.every((w) => before.includes(w));
}

/** 포스터로 이어 갈 때 넣을 짧은 줄 (목록 · 차례의 항목) */
export const posterPoints = (pages: readonly CardPage[]) =>
  pages
    .flatMap((p) =>
      p.parts.flatMap((x) =>
        x.kind === "list" || x.kind === "steps" ? x.items.map((i) => i.a.replace(/\n/g, " ")) : [],
      ),
    )
    .filter((t) => t && t.length <= 20)
    .slice(0, 4);

/** 장에 적힌 글 전부 */
export const pageText = (p: CardPage) =>
  p.parts.map((x) => [x.text, x.sub, ...x.items.flatMap((i) => [i.a, i.b])].join(" ")).join(" ");

/**
 * "○○ 글자 (한 단계 더) 작게" 칩인데 ○○ 조각이 이미 가장 작은 단계면 true — 그 칩은 보이지 않는다
 * (2026-12-07 대표 시험: 더 줄일 수 없는 "물그릇"에도 칩이 계속 나옴). 줄이는 차례 = big m → big s → title s
 */
export function cannotShrink(pages: readonly CardPage[], chip: string): boolean {
  const m = /^(.+?)\s*(?:글자|글씨)/.exec(chip.trim());
  if (!m || !/작게|줄여/.test(chip)) return false;
  const word = m[1].replace(/["'“”‘’]/g, "").trim();
  if (!word) return false;
  const hit = pages.flatMap((p) => p.parts).find((x) => x.text.includes(word));
  return Boolean(hit && hit.kind !== "big" && hit.size === "s");
}
