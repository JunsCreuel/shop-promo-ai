import "server-only";
import type { RESEARCH_LOOKS } from "@/components/admin/fullDraft";
import type { FullAspect } from "./fullRender";

/**
 * 레퍼런스 기법 그림 지시 (2026-11-22 사용자 "레퍼런스를 하나하나 읽어 보고 디자인 기법을 정리해서 포스터 디자인이 더 다양해야").
 * 목록·레퍼런스 번호·업종 = docs/design/reference-techniques.md. 레퍼런스의 짜임 규칙만 옮기고 그림·문구·가게 이름은 옮기지 않는다.
 * 서버에만 둔다 (지시문은 손님 화면 코드에 나가지 않음).
 */
export type ResearchLook = (typeof RESEARCH_LOOKS)[number];
/** 격자 카탈로그 칸 (메뉴·아트 이름 + 가격, 사장님이 적은 그대로) */
export type GridItem = { name: string; price: string };
type Ctx = {
  aspect: FullAspect;
  word: string;
  items: GridItem[];
  q: (t: string) => string;
  /** 주문서 업종 id (정보 패널의 주인공·글꼴) */ industry?: string;
  /** 헬스·필라테스·요가 가운데 헬스장 (industryDesign fitnessKind) */ gym?: boolean;
};

const wide = (a: FullAspect) => a === "16:9" || a === "21:9";

/**
 * 상업 홍보물 레이아웃 (2026-11-24 사용자 "난 이런 퀄리티를 원하는 게 아니야" + 레퍼런스: 헬스장 6장(시장가 약 55,000원) · 피부 8장(29,000~160,000원)).
 * 짜임만 옮긴다 (문구·숫자·가게 이름·그림은 옮기지 않음). 업종 결 = 헬스장(어둡고 강하게) · 뷰티(밝고 정돈) · 그 밖(깔끔한 상업형).
 */
type Flavor = "gym" | "studio" | "beauty" | "plain";
const flavorOf = (c: Ctx): Flavor =>
  c.industry === "fitness"
    ? c.gym === false
      ? "studio"
      : "gym"
    : c.industry === "skin" || c.industry === "nail" || c.industry === "hair"
      ? "beauty"
      : "plain";
const PROMO_HERO: Record<Flavor, string> = {
  gym: "one fit, athletic adult with real, well-defined muscles and natural skin (never waxy or plastic), mid-exercise (a deadlift, a dumbbell curl or a kettlebell press) or standing confidently, under a hard spotlight in a dark, dim gym",
  // 2026-11-24 헬스 시험: 필라테스 쪽 주인공 문장이 없어 사람 없는 빈 운동실을 그림
  studio:
    "one lean, real person in a graceful pilates or yoga pose (on a reformer or a mat), the whole body or most of it in frame, in soft daylight in a bright, calm studio",
  beauty:
    "a beauty portrait of a model: face, neck and bare shoulders, luminous natural skin with real texture, one hand lightly touching the cheek or the shoulder, calm and confident",
  plain: "the product or the person the texts are about, beautifully lit",
};
/** 메뉴 이름·가격 줄 (사장님이 적은 그대로, 칸마다 따로 받음 — 한 줄로 넣으면 이름·가격을 나눠 그려 "빠진 글"이 됨) */
const itemRows = (c: Ctx, where: string) =>
  c.items.length >= 2
    ? `${where} lists these items, one row each, the name on the left and the price on the right in the accent color: ${c.items.map((it) => `${c.q(it.name)} ${c.q(it.price)}`).join("; ")}. Never swap names and prices.`
    : "";
const CONTACT_FOOTER =
  "Footer: a solid band across the very bottom with the shop name on the left, and on the right the phone number large with a small phone icon and the address small with a small pin icon — only those that are among the given texts (never an empty icon or a placeholder number).";
const PROMO_GRID =
  "Dense but orderly, like a professional Korean promo designer's work, never a presentation slide: every block aligned to one clear grid, strong size contrast between the headline, the price and the small text, the hero photographed with real light and depth.";

/** 정보 패널의 주인공 (업종마다) */
const PANEL_HERO: Record<string, string> = {
  skin: "a model's face, neck and bare shoulders in a soft 3/4 view, luminous but natural skin with real texture, a calm and confident expression",
  nail: "a graceful hand, or two, showing the finished nails, softly lit, with the wrist and part of the forearm in frame",
  hair: "a model's head and shoulders showing the finished hairstyle, its movement, volume and shine clearly visible",
  fitness:
    "one athlete mid-movement (a dumbbell curl or a kettlebell swing on a dark palette, a pilates or yoga pose on a light palette), athletic with real muscle definition and natural skin (never plastic), in strong directional side light; the face may be cropped by the top edge",
};

/**
 * 에스테틱 디자인 세트 (2026-12-04 대표 "에스테틱도 열자, 레퍼런스 참고해서 디자인 세트 세팅해" — 레퍼런스 215장을 짜임 E1~E6 으로 묶음).
 * 짜임만 옮긴다 (문구 · 숫자 · 가게 이름 · 그림은 옮기지 않음). 피부과 레퍼런스의 시술 · 기기 · 전후 사진은 쓰지 않는다 (피부관리실은 의료가 아님).
 * 처음 지시("글자는 모두 명조 · 강조는 크기로만 · 모공이 보이는 피부")는 대표 "되게 별로네" → 등급 높은 레퍼런스대로 다시 씀:
 * 굵은 고딕과 가는 글씨의 대비 · 화보처럼 보정한 모델과 손 동작 · 한 가지 색을 과감하게 · 흰 카드나 반투명 칸.
 */
const EST_COMMON = [
  "Art direction: the level of a top Seoul beauty-marketing agency's campaign poster. One main color carries the whole poster (backdrop, clothing, panels and dark text in tones of that one color), plus white.",
  "Type: crisp, modern Korean gothic with tight spacing and strong contrast of weight and size, in three clear steps: the headline extra-bold and by far the largest Korean text; names and prices bold, the price numerals about 1.5 times the size of the names, with a small 원; everything else light and small. Never a Myeongjo, brush, typewriter or handwritten face for Korean, and never one weight for everything. Every text runs horizontally on one shared margin, and no text crosses a face.",
  "No devices, needles, gloves, ampoules or medical look, no before/after comparison, no stickers, stamps, icons, sparkles or doodles. If a photo of the shop's own room, work or person is given, use it as the photograph described here.",
];
/** 사람이 나오는 네 가지 */
const EST_MODEL =
  "The model is an adult Korean woman around thirty, photographed like a premium skincare campaign: hydrated, luminous skin with soft highlights, professionally retouched but still real skin with fine texture, fresh light makeup, neat styled hair, a natural expression. Soft beauty-dish light with gentle shadows, sharp focus on the eyes. Shoulders and chest stay covered by the clothing.";
const EST_FOOTER =
  "At the very bottom one slim line: the shop name in bold, then the phone number and the address light and small, only those among the given texts (no empty icon or placeholder).";
const estRows = (c: Ctx, how: string, none: string) =>
  c.items.length >= 2
    ? `${how}: ${c.items.map((it) => `${c.q(it.name)} ${c.q(it.price)}`).join("; ")}. Never swap names and prices.`
    : none;
/** 영문 제목 (2026-12-04 대표 승인 "6종 중 2종만"): 정해 둔 말만, 사장님 글의 계절 · 상황에서 */
export const EST_WORD_LOOKS: ReadonlySet<string> = new Set<ResearchLook>(["estface", "estprice"]);
export function estWords(
  look: string,
  situation: string | undefined,
  texts: readonly string[],
): string {
  if (look === "estprice") return "Price List";
  if (look !== "estface") return "";
  const all = texts.join(" ");
  const season = /겨울|크리스마스/.test(all)
    ? "Winter"
    : /가을/.test(all)
      ? "Autumn"
      : /여름/.test(all)
        ? "Summer"
        : /봄/.test(all)
          ? "Spring"
          : "";
  const what = situation?.split("-")[1];
  const first =
    season ||
    (what === "welcome"
      ? "First Visit"
      : what === "new"
        ? "New"
        : what === "anniversary"
          ? "Special"
          : "");
  return `${first} ${what === "welcome" || what === "anniversary" ? "Beauty Event" : "Beauty Care"}`.trim();
}

const DESIGNS: Record<ResearchLook, (c: Ctx) => string[]> = {
  /** E1 인물 + 가격 카드 (21장) */
  estcard: (c) => [
    `Technique: campaign model above a price card. ${wide(c.aspect) ? "The left 55%" : "The upper 55%"} is the campaign photograph on a plain backdrop in the main color: the model on the right, from the top of her hair to her upper body, turned slightly toward the headline, sleek low bun, fine white knit top, fingertips lightly touching her cheek. On her left, on the empty backdrop, the headline in white, extra-bold, broken into two or three short lines; the shop name or the small label light above it; the date line, if given, below it in one small pill in the darkest tone of the main color. The main color continues behind the card down to the bottom edge of the poster.`,
    `${wide(c.aspect) ? "On the right" : "In the lower part"}, overlapping the bottom edge of the photograph, one large white card with rounded corners and generous inner margins.`,
    estRows(
      c,
      "The card holds one row per item with thin hairlines between rows, the name bold on the left in near-black, the price on the right, larger, extra-bold, in the darkest tone of the main color",
      "The card holds the offer: the treatment name in bold, and its price or discount in extra-bold numerals several times larger in the darkest tone of the main color; the remaining short lines small below a hairline.",
    ),
    EST_FOOTER,
    EST_MODEL,
    ...EST_COMMON,
  ],
  /** E2 얼굴 클로즈업 (43장) */
  estface: (c) => [
    "Technique: full-bleed campaign portrait with an English serif title. ONE moody campaign photograph in the main color fills the whole poster: the model close up, looking straight at the camera, a few loose strands of hair, one hand at her jaw, a soft knit or turtleneck in the same color as the backdrop, cinematic side light. Her face fills the upper 55%; below it the photograph falls smoothly into the main color.",
    c.word
      ? `Over the lower 45%, centered and never over the face: the English title ${c.q(c.word)} in white in an elegant high-contrast serif, spelled exactly; its last two words large on one line, and any words before them in a lighter italic of the same serif just above, slightly overlapping. Directly under it the Korean headline in white bold gothic, at least half the height of the English letters.`
      : "Over the lower 45%, centered and never over the face: the Korean headline in white, extra-bold and very large.",
    estRows(
      c,
      "At the bottom a row of equal translucent frosted boxes with thin light borders, one per item (at most three in a row), the name small above and the price bold and larger below it, in white",
      "At the bottom the price or offer in large extra-bold white numerals inside one translucent frosted box with a thin light border; the other short lines small and light on one line under it.",
    ),
    "The shop name once, small and light, alone in the top right corner.",
    EST_MODEL,
    ...EST_COMMON,
  ],
  /** E3 인물 가격표 (24장) */
  estprice: (c) => [
    `Technique: editorial price list. ${wide(c.aspect) ? "The right 35%" : "The right 38%"} of the poster, from the top edge to the bottom edge and running off the right edge, is one sharp campaign close-up: half of the model's face, one eye open, full natural lips, a loose strand of hair, warm glowing skin. The rest is a plain, very light tint of the main color, with a straight clean edge between the two.`,
    c.word
      ? `Top left: the English title ${c.q(c.word)} in an elegant, upright high-contrast serif in the darkest tone of the main color, very large, spelled exactly, letters only; right under it the Korean headline in bold gothic.`
      : "Top left: the Korean headline, extra-bold and very large, in the darkest tone of the main color.",
    estRows(
      c,
      "Below, filling the rest of the column evenly, the price list, one row per item with thin hairlines between rows, the name bold on the left, the price extra-bold and larger, aligned right in the darkest tone of the main color",
      "Below, filling the rest of the column evenly, the info lines, one per row with thin hairlines between rows, any price extra-bold and larger, aligned right.",
    ),
    "Conditions and small notes come last, small and light.",
    EST_FOOTER,
    EST_MODEL,
    ...EST_COMMON,
  ],
  /** E4 정물 한 컷 (21장) */
  eststill: (c) => [
    // 위는 글, 아래는 물건으로 나누면 세 번 다 사진이 상자로 잘림 → 위에서 내려다본 한 장의 천 위에
    "Technique: luxury flat lay, seen from directly above. ONE continuous surface of smooth satin or matte stone in the main color fills the entire poster, up to all four edges, in one single photograph: never a horizontal split, color panel, frame, card or inset picture. A few beautiful things in tones of that same color lie along the right and bottom edges, large and partly cropped by them, such as a wide satin ribbon tied into a soft bow (for a gift, an anniversary or a holiday), a glossy swoosh of cream, a folded towel with one fresh flower. Two things at most, unlabeled, in low side light with crisp highlights and long soft shadows that fall across the empty surface. No people, no bottles or jars with labels.",
    "The type lies directly on the empty part of that surface, left-aligned from the upper left: the small label light, under it the headline in white (or in the darkest tone on a pale surface), extra-bold and very large in two short lines, then the date line in one small pill.",
    estRows(
      c,
      "Under it, a compact list, the name light and the price extra-bold beside it",
      "The price or discount, if given, stands alone in extra-bold numerals almost as large as the headline, on the empty surface below the date line, never on the objects; an original price small above it.",
    ),
    "The shop name small on the last line.",
    ...EST_COMMON,
  ],
  /** E5 관리 장면 (18장) */
  estcare: (c) => [
    "Technique: treatment scene. ONE warm, golden campaign photograph fills the whole poster: the client lying relaxed with closed eyes and a faint smile, her hair wrapped in a white towel, while the therapist's two bare, well-groomed hands cup her cheeks (massage the scalp for a head or scalp treatment, rest on the covered shoulders and upper back for a body treatment, as the texts say). Skin glows with a little oil, low lamp light, deep amber and brown shadows. Exactly one client and one pair of hands, anatomically correct, the therapist's face out of frame.",
    "The scene sits in the lower 60%; the photograph simply gets darker toward its top and bottom in one smooth, gradual fade (never a bar, band, strip or panel with an edge behind the texts). The dark upper 40% carries the type, centered: the small label light, the headline in ivory, extra-bold and very large, with nothing drawn around it, and the date line small and light under it. The client is covered by a white towel up to the collarbone.",
    estRows(
      c,
      "Across the lowest part, over a soft dark fade, slim rows with thin hairlines between them, one per item, the name on the left and the price on the right, larger and extra-bold, all in ivory",
      "Across the lowest part, over a soft dark fade, the price or offer in large extra-bold ivory numerals, the remaining short lines small and light beside or under it.",
    ),
    EST_FOOTER,
    ...EST_COMMON,
  ],
  /** E6 여백 안내 (8장) */
  estquiet: () => [
    "Technique: elegant announcement. One softly lit, slightly blurred photograph in the main color fills the poster, rich and tactile: folds of satin, a satin ribbon across the poster, or sheer fabric with a flower's shadow falling on it. No people. The middle stays calm and even.",
    "Everything is centered on one axis. The small label light at the top; the headline in extra-bold gothic, large; the date, if given, as the second hero in large, light, elegant numerals, written once exactly as given, with a short hairline above and below it. The remaining short lines small and light under it, the shop name last near the bottom. Text in white on a deep tone, or in the darkest tone on a pale one.",
    ...EST_COMMON,
  ],
  /** 한상 다크 (리서치 2-4-6, RS-04·RS-09·AR-39·AR-43) */
  darktable: () => [
    "Technique: Korean dark table. The whole background is a very dark, warm brown (between #1E1712 and #2A1E16), like a dimly lit wooden table at night; no bright scenery, no other room.",
    "The dish is the hero, photographed from a 45-degree front angle: the bowl or plate is about 70% of the poster's width, sits in the lower half and is cropped about 6% by the bottom edge, with the rim, the broth or sauce surface and real texture clearly visible. A gentle, thin wisp of steam rises from it, covering at most 15% of the poster. One warm, soft light falls on the food from above.",
    "Typography: the headline large in the upper part in a Korean brush-calligraphy style display face, in a warm cream color (#E8D3A6); the other texts small in a clean Korean gothic in cream or white. The price sits inside one small square tag in deep red (#C8102E) with white numbers, near the dish. The shop name small, once.",
    "No flames, fire, gold foil, glitter or sparkles. No badges, stickers or doodles. Side dishes only when the texts name them or the menu is a set meal. No loose garnish scattered on the table or floating in the air.",
  ],
  /** 콜아웃 라벨 (리서치 2-4-6, RS-02·RS-14·AR-45) */
  callout: () => [
    "Technique: callout labels. A real overhead (top-down) photograph of the food or the table spread fills 70-85% of the poster, in soft natural light, with true-to-life colors.",
    "Three to five short labels point to the items in the photo: each label is a small, clean Korean gothic text placed near the edge of the poster, connected to its item by one thin straight line (about 1.5px) that ends in a small solid dot (about 8px) on the item. Lines never cross the food's center or each other, and never cover the main dish. Use the given info lines and menu names as the labels; do not invent new ones.",
    "The headline sits in the top 15% of the poster in a bold, modern Korean gothic, on a calm solid strip or the calmest area of the photo. The price clear and large near the main item or at the bottom. The shop name small, once.",
    "No sparkles, emoji, stickers, badges, brand bottles or cans, and no readable text on packaging.",
  ],
  /** 질감 접사 (SC-03: AR-01·AR-03·AR-05·AR-48·NL-14) */
  macro: () => [
    "Technique: texture macro. ONE extreme close-up photograph fills the whole poster: the texture of the product or the finished result itself is the hero (a drop of serum or cream on skin, the glossy surface of finished nails, the cut cross-section of a cake, the airy crumb of bread, the crema on coffee, the petals of a bouquet), so close that you can almost touch it. Real, tactile detail, soft directional light, shallow depth of field.",
    "The texts are small and quiet: grouped in one corner or along one edge, on the calmest part of the photo (the headline is still clearly the largest text). Use a small solid panel behind them only if needed for legibility.",
    "No frames, stickers, doodles, badges or extra props.",
  ],
  /** 부분 클로즈업 (SC-04: AR-64·AR-65·NL-16) */
  bodycrop: () => [
    "Technique: body-line crop. Instead of a whole person, ONE large crop of a body part fills about 60-70% of the poster, cropped boldly by the poster's edges: hands with finished nails, the shoulder and neckline, the line of the back, feet on a mat or a reformer, a hand on the cheek. No face is needed. Real skin texture, soft natural light, a calm plain background.",
    "Wide, calm empty space around the crop holds the texts, small and orderly on one axis; the headline in an elegant typeface (a refined serif or a light gothic).",
    "No props, frames, stickers or decorations.",
  ],
  /** 3단 나눔 (SC-07: AR-22·AR-67) */
  triptych: (c) => [
    `Technique: three-panel split. The poster is divided into three ${wide(c.aspect) ? "side-by-side" : "vertical"} bands of equal width with hard straight edges and no gaps or frames: a photograph, then a solid color panel, then a second photograph.`,
    "The two photographs show the same subject in two different crops (one close-up, one wider) with the same light and tone, so they read as one shoot.",
    "All the texts sit inside the middle solid color panel, stacked and centered: the headline, the info lines, the price and the shop name. The panel color comes from the palette and the photos.",
    "No stickers, doodles or extra shapes.",
  ],
  /** 흑백 + 한 색 (SC-05: AR-08·AR-21·AR-62·AR-75·HR-13) */
  mono: () => [
    "Technique: black-and-white with one color. The photograph is black and white, with rich contrast and real film grain. Exactly ONE accent color from the palette is used, only for the headline or for one simple shape (a bar, a circle or an underline); everything else is black, white and grey.",
    "The subject large and close. The headline in a bold sans-serif or a large serif, the other texts small and clean.",
    "No other colors, gradients, stickers or doodles.",
  ],
  /** 세리프 화보 (SC-11: SK-07·HR-07·AR-07·AR-21·AR-48·AR-61·AR-76·AR-79·CF-01·CF-09) */
  serif: (c) => [
    c.word
      ? `Technique: editorial serif. The English word ${c.q(c.word)} is set large across the top of the poster like a magazine masthead, in an elegant high-contrast serif (regular or medium weight, never heavy, never condensed), spelled exactly ${c.q(c.word)}. It does not hide behind the subject.`
      : "Technique: editorial serif. The headline is set large across the top of the poster like a magazine masthead, in an elegant Korean serif (Myeongjo style, medium weight, never heavy).",
    "Below it, one refined photograph of the hero, large, in soft natural or studio light, on a calm muted background from the palette.",
    "The Korean texts are small, quiet and generously spaced, aligned to one clean axis, in a clean gothic or a refined Korean serif. Lots of air. At most three colors.",
    "No stickers, badges, doodles, heavy shapes or glossy effects.",
  ],
  /** 큰 한 글자 (SC-08: AR-34·AR-37·SK-05·HR-09·ED-06) */
  glyph: () => [
    "Technique: giant single character. EXACTLY ONE Korean syllable taken from the headline or the menu name (the most meaningful one, such as the key syllable of the dish's name) is drawn enormous, taller than half of the poster, in a heavy brush-calligraphy style or an extra-bold gothic, as the main graphic. It must be a syllable that already appears in the given texts. If the texts contain a discount or a price, the giant element may instead be that number exactly as written.",
    // 2026-11-22 실제 사이트 음식점 시험: "뚝배기 불고기"에서 "뚝"과 "기" 두 글자를 크게 그림
    "Only one character is giant. Never enlarge a second character, never split the headline into giant characters at the top and bottom, and never stack several giant characters; every other text stays at its normal size.",
    "The product photograph is large and overlaps part of the giant character, creating depth. Background: one bold solid color or a very dark tone.",
    "The other texts are small and orderly next to the character; the headline is still written in full once.",
    "No stickers, doodles or extra decorations.",
  ],
  /** 세로 붓글씨 (SC-09: RS-04·RS-13·AR-40·AR-42) */
  brushv: () => [
    "Technique: vertical brush title. The headline (or the dish name) is written VERTICALLY in Korean vertical writing, top to bottom, in a large brush-calligraphy style, as a tall column along one side of the poster (about a quarter of its width).",
    "The dish photograph fills the rest of the poster, large, from a 45-degree angle, on warm cream paper or a dark wooden tone. One small red square seal-like accent at most.",
    "The price is written horizontally, clearly readable near the dish. The other texts small and horizontal.",
    "No stickers, doodles, flames or glitter.",
  ],
  /** 리소 그림 (SC-14: AR-52~AR-54·AR-56~AR-59) */
  riso: () => [
    "Technique: risograph illustration. The whole poster is a flat illustration printed in two or three spot colors from the palette on off-white paper: the product drawn as simple, flat, friendly shapes with no gradients, the color layers slightly off-register, with visible grain and halftone dots, like a riso print.",
    "No photographs. The texts are part of the print in one of the spot colors, bold and clean.",
    "At most three spot colors in total. No 3D, glow or glossy effects.",
  ],
  /** 다이너 (SC-17: AR-27·AR-55) */
  diner: () => [
    "Technique: diner sign. Two or three thick horizontal color bands run across the poster, one of them a simple checkerboard pattern. ONLY the headline is set in rounded, chunky, bold display letters like an old diner sign (in Korean), with a thin outline; keep every syllable's exact shape and spelling.",
    // 2026-11-22 실제 사이트 카페 시험: 다이너 글씨를 가게 이름에도 써서 "볕드는 오후"의 "볕"이 "뵅"으로 그려짐 (두 번 다 글자 검사 탈락)
    "Every other text, including the shop name and the price, is set in a plain, clean Korean gothic so every letter stays exactly as given.",
    "The product is a big, sharp cut-out photograph that overlaps the bands.",
    "A warm, cheerful palette: a cream base plus a red and one more color. The price in a bold rounded label.",
    "No neon glow, 3D effects or glitter.",
  ],
  /** 팝 콜라주 (SC-19: AR-28) */
  // 음식점은 재료 누끼를 빼고 같은 음식만 (2026-11-28 대표 "라멘 고기·달걀이 그릇 밖에" — 음식에서 꺼낸 재료가 따로 놓이면 실제 상차림처럼 안 보임)
  popcollage: (c) => [
    `Technique: pop collage. Three to five cut-out photographs (the same real product from different angles${c.industry === "food" ? ", the whole dish each time, never a topping or ingredient on its own" : ", plus one or two of its ingredients"}) are tilted at different angles and overlap like a collage, each with a thin white sticker outline.`,
    "A bright solid background with two or three simple primary-colored shapes (a circle, a squiggle, a star). Energetic but organized.",
    "The headline big and bold in one clear block; the price in one bold label; the other texts grouped together.",
    "Every cut-out shows the same real product; do not invent other products.",
    // 2026-11-22 실제 사이트 카페 시험: 누끼를 여러 장 되풀이하면서 글 덩어리까지 세 번씩 되풀이 (두 번 다 글자 검사 탈락)
    "Only the photographs repeat. All the texts appear together in ONE block, each text exactly once; never put text on the cut-outs or copy a text block next to each cut-out.",
  ],
  /** 스크랩북 (NL-12·AR-18) */
  scrapbook: () => [
    "Technique: scrapbook. Two or three instant-photo prints with white borders (the product or the finished result from different views) are slightly tilted and held with small pieces of masking tape on a plain paper background.",
    "The headline in bold condensed letters; the info lines as small typed labels or one short handwritten-style note (only the given texts, spelled correctly).",
    "A tidy, personal, editorial feel. No stickers, emoji or doodles.",
  ],
  /**
   * 큰 날짜 (SC-21·SC-25: AR-71·ED-05·MD-02).
   * 2026-11-24 사용자 "큰 날짜도 배경 사진이 있어야지" → 파스텔 단색 + 평면 그림 대신 사진 한 장을 배경으로, 그 위에 날짜를 크게.
   * 같은 날 시험: 날짜가 없을 때 가격을 키워 한 번 더 씀(헬스) → 이미 다른 데 있는 숫자는 키우지 않는다
   */
  datebig: () => [
    "Technique: big date over a photo. One real photograph fills the whole poster as its background: the product, the treatment or the place this poster is about, in soft natural light, with a calm area for the text (a gentle darkening, a soft gradient or a slight blur behind the text is fine).",
    "The date or time from the given texts is the largest element, set huge and bold directly over the photo (white or a light color on a dark area, dark on a light area), written exactly as given, once. If the texts contain no date or time, the headline becomes the large element instead. Never enlarge a price or any number that already appears in another line, and never write any text a second time to make it big.",
    "The headline second in size, the other info lines small and orderly on one side, the shop name once at the bottom.",
    "No flat illustrations, stickers, doodles or extra frames.",
  ],
  /**
   * 정보 패널 (2026-11-24 사용자가 가져온 피부·제모·헬스 프로모션 포스터 3장의 짜임만 — 문구·숫자·그림·가게 이름은 옮기지 않음):
   * 위 = 배경에 녹아든 주인공 + 굵기를 섞은 큰 제목, 아래 = 둥근 정보 패널 2~3개(가격 줄 · 체크 혜택), 맨 아래 = 연락처 띠.
   * 사용자 "지금 같은 PPT 형식 말고" — 평평한 바탕에 흰 상자를 늘어놓지 않고 사진의 빛·재질 위에 패널을 얹는다.
   */
  infopanel: (c) => {
    const ind = c.industry ?? "";
    const gym = ind === "fitness";
    const beauty = ind === "skin" || ind === "nail" || ind === "hair";
    const rows = c.items.length >= 2 ? c.items : [];
    return [
      `Technique: promotion info board — a polished Korean commercial promotion poster finished by a professional designer, never a presentation slide. ${wide(c.aspect) ? "The hero stands large on the right half and the headline block sits on the left; the info panels run in one row across the lower third, under the headline." : "The upper half is the hero zone: the hero large on the right side, the headline block on the left over the calm background. The lower part is the info zone."}`,
      `Hero: ${PANEL_HERO[ind] ?? "the person or the product the texts are about"} (if a photo of the shop's own work is given, that is the hero instead). Beautifully lit and cropped by the top or right edge, it blends into the background with no box, frame or hard photo edge: the background tone continues around it as a soft gradient with gentle light.`,
      `Headline block: the dates, if given, as one small thin line on top; then the headline in two or three lines, very large, ${gym ? "in an extra-bold italic Korean gothic, white, with the key words in the accent color and a soft glow of that color" : beauty ? "in a thin, elegant face (a light Korean serif or a light gothic), with the key words in the accent color or in one heavier weight" : "in a bold modern Korean gothic mixing weights, with the key words in the accent color"}; then one short sub line, small.`,
      rows.length
        ? `Info zone: two or three rounded panels side by side on one grid with equal gaps (in two rows if there is no room). One panel lists these rows, each with the name on the left and the price on the right in the accent color, the rows separated by thin hairlines: ${rows.map((it) => `${c.q(it.name)} ${c.q(it.price)}`).join("; ")}. Never swap names and prices. Another panel holds the benefit or condition lines as a short list with small check marks, the key amount in each line in the accent color.`
        : "Info zone: two or three rounded panels side by side on one grid with equal gaps: the treatment or program with its price large in the accent color in one, the benefit or condition lines as a short list with small check marks in another, the key amount in each line in the accent color.",
      "A panel may carry a short title in a small tab-shaped label at its top edge, but only when one of the given texts works as that title; never invent panel titles and never use the shop name as one.",
      gym
        ? "On a dark palette the panels are dark with thin glowing outlines in the accent color, and one bold diagonal line in the accent color slices between the hero zone and the info zone. On a light palette the panels are clean white with soft shadows."
        : "The panels are translucent frosted white with very soft shadows and hairline borders, floating over the soft background (on a dark palette: dark translucent panels with thin light outlines).",
      // 2026-11-24 실제 사이트 피부 시험: 전화번호는 글 목록에 없는데 빈 전화 아이콘만 그림
      "Footer: a slim band at the very bottom with the shop name on the left. A phone number or an address goes on its right only if it is among the given texts (a small phone icon only right next to a given phone number); otherwise the footer holds the shop name alone. Never draw an empty icon or a placeholder number.",
      "Not a slide: no plain white boxes on a flat background, no clip-art icons, no bullet points filling the poster, no stock-template look. Real photographic depth, light and material, generous margins.",
    ];
  },
  /** 모델 크게 (헬스장 레퍼런스: 큰 글자 앞에 선 사람 + 가격 블록 + 혜택 칸 + 연락처 띠 / 피부: 왼쪽 모델 + 오른쪽 굵은 제목 + 반전 상자) */
  promohero: (c) => {
    const f = flavorOf(c);
    return [
      `Technique: commercial promotion poster with a big hero. ${wide(c.aspect) ? "The hero on the right half, the headline and the offer on the left, the benefit boxes and the footer along the bottom." : "The top 60% holds the hero and the headline; the bottom 40% holds the offer block, a row of benefit boxes and the footer."}`,
      f === "gym"
        ? `Hero: ${PROMO_HERO.gym}, cleanly cut out and standing in the middle in front of the headline: the headline is set so large, in two or three stacked lines, that the person overlaps part of the letters (text behind the subject), every letter still readable.`
        : `Hero: ${PROMO_HERO[f]}, large on one side, blending into a soft light background with no box or frame${f === "beauty" ? ", two or three small four-point sparkles near the face" : ""}; the headline sits on the other side.`,
      f === "gym"
        ? "Headline in a huge extra-bold condensed Korean gothic, slanted, white with the key words in the accent color, with a rough grunge or brushed-metal texture; behind it only one effect: faint speed streaks or a few flying sparks."
        : "Headline in an extra-bold Korean gothic in the deep text color, two or three short lines, with one line reversed in white on a solid accent-colored box; a short sub line below it in a light gothic.",
      "Offer block: the label text in a small slanted pill tag, then the main price (or the discount) very large in the accent color with its unit small; a limit or condition, if given, inside a round stamp-like badge.",
      // 2026-11-24 헬스 시험: 정가 "200,000원"·"선착순 마감" 배지를 지어내 탈락
      "Never invent an original price, a discount, a deadline or a limit: draw a strike-through price or a stamp badge only when that exact text is among the given texts; otherwise leave them out.",
      itemRows(c, "Under the offer block, a compact price list"),
      "Benefit row: the remaining short info lines, each in its own small box or chip, side by side in one row (three or four), each with a small simple line icon or check mark — never step numbers like 01, 02.",
      CONTACT_FOOTER,
      PROMO_GRID,
    ].filter(Boolean);
  },
  /** 체크·가격 줄 (피부 레퍼런스: 모델 + 굵은 제목 + 체크 상자 → 진한 혜택 띠 → 알약 가격 줄 / 16만 원 리플릿: 3단 칸 / 헬스장: 체크 리본 + 알약 줄 + 불빛) */
  promolist: (c) => {
    const f = flavorOf(c);
    const rows = c.items.length >= 2 ? c.items : [];
    const rowText = rows.map((it) => `${c.q(it.name)} ${c.q(it.price)}`).join("; ");
    return [
      "Technique: commercial checklist poster with clear information modules.",
      f === "gym"
        ? `Top half: the headline across the top in a huge slanted extra-bold Korean gothic with a metallic or cracked texture and a warm glow, under one or two hard spotlights; ${PROMO_HERO.gym} on the right; on the left two or three short info lines, each starting with a bold check-mark ribbon in the accent color.`
        : `Top half: ${PROMO_HERO[f]} on one side in soft light; on the other side the headline in an extra-bold Korean gothic (one line reversed on a solid accent box), a short sub line, and a checklist of two or three short info lines, each with a small checkbox icon.`,
      "Middle: a full-width band in the deep color with the label text in a small white pill and the main offer line next to it.",
      rows.length
        ? `Bottom: ${f === "gym" ? "dark pill-shaped rows with a thin accent outline and a small chevron" : rows.length === 3 && f === "beauty" ? "either three equal columns (the name in the accent color above the price) or three rounded pill-shaped rows" : "rounded pill-shaped rows on a soft accent background"}, one per item, the name bold on the left and the price large on the right in the accent color: ${rowText}. Never swap names and prices.`
        : `Bottom: two or three ${f === "gym" ? "dark pill-shaped rows with a thin accent outline" : "rounded pill-shaped rows"} holding the remaining info lines, the key amount in each in the accent color.`,
      f === "gym"
        ? "One effect only: a low orange glow or a few embers rising at the bottom edge."
        : "",
      CONTACT_FOOTER,
      PROMO_GRID,
    ].filter(Boolean);
  },
  /** 사진 + 강조 띠 (헬스장 레퍼런스: 위 사진 2/3 + 세 줄 큰 제목, 가운데 줄은 색 상자 + 아래 진한 띠에 혜택·큰 전화 / 피부: 위 모델 · 아래 색 면) */
  promoband: (c) => {
    const f = flavorOf(c);
    return [
      "Technique: photo with a highlight band.",
      `One photograph fills the top two thirds: ${f === "gym" ? "a muscular athlete seen from behind holding a kettlebell or a dumbbell, the back lit by a hard side light against a dark textured wall" : PROMO_HERO[f] + ", on a bright, clean background"}.`,
      // 2026-11-24 피부 시험: 머리글 자리가 없어 머리글을 빼먹고 "빠진 글"로 탈락
      `Over the lower part of the photo: the label text in a small pill, then the headline in two or three short stacked lines, huge and centered, ${f === "gym" ? "in an extra-bold gothic, white and the accent color, the middle line in black on a solid accent-colored box" : "in an extra-bold gothic in the deep text color, one line reversed in white on a solid accent-colored box"}.`,
      `The bottom third is a solid ${f === "gym" ? "near-black" : "deep accent-colored"} band: the offer and benefit lines (one to three) with the key words in the accent color${f === "gym" ? " and a thin underline" : " in white"}, then the shop name and the phone number large on one line with a small phone icon, the address small below — only those among the given texts.`,
      itemRows(c, "Inside the band, above the shop name, a compact price list"),
      "No other boxes, badges or decorations.",
      PROMO_GRID,
    ].filter(Boolean);
  },
};
/** 에스테틱 세트 — 주인공(인물 · 정물 · 장면)을 짜임이 정한다 */
export const EST_LOOKS: ReadonlySet<string> = new Set<ResearchLook>([
  "estcard",
  "estface",
  "estprice",
  "eststill",
  "estcare",
  "estquiet",
]);
/** 그 가운데 사람이 나오는 것 */
export const EST_PEOPLE: ReadonlySet<string> = new Set<ResearchLook>([
  "estcard",
  "estface",
  "estprice",
  "estcare",
]);
/** 상업 레이아웃 (정보 패널 포함) — 연락처를 아래 띠에 넣고, 숫자 없는 짧은 구역 이름 두 개까지 허용 */
export const PROMO_LOOKS: ReadonlySet<string> = new Set([
  "infopanel",
  "promohero",
  "promolist",
  "promoband",
]);

/** 모든 레퍼런스 기법 공통 (리서치 1장 "상용 홍보물이 AI 결과물과 다른 점") */
const COMMON_NUMBERS =
  "Every number in these instructions (percentages, sizes, color codes) is a measurement for you, never text: do not print any of them on the poster.";
const COMMON_FEW =
  "Keep it like a real Korean shop poster: few words (about four to six text lines), three or four colors, one kind of decoration at most, the shop name once. Never break a Korean word across two lines.";
// 정보 패널은 가격 줄·혜택 줄이 많아서 "네~여섯 줄" 대신 장식만 줄인다
const COMMON_BOARD =
  "Keep it like a real Korean shop poster: three or four colors plus the photo, no decorations beyond the check marks and hairlines (and the one diagonal line for a gym), the shop name once. Never break a Korean word across two lines.";

// 상업 레이아웃은 레퍼런스처럼 정보가 빽빽하다 — 줄 수를 줄이지 않고 효과·색만 묶는다
const COMMON_PROMO =
  "Keep it like a real Korean commercial promo poster: three or four colors plus the photo, at most one kind of effect, the shop name only in the footer (and at most once more small at the top). Never break a Korean word across two lines.";

// 가격 줄이 많을 수 있어 줄 수는 묶지 않는다
const COMMON_EST =
  "Never draw a price row, an original price, a discount, a date or a condition that is not among the given texts. The shop name once. Never break a Korean word across two lines.";

export function referenceDesign(look: ResearchLook, ctx: Ctx): string[] {
  return [
    ...DESIGNS[look](ctx),
    COMMON_NUMBERS,
    look === "infopanel"
      ? COMMON_BOARD
      : PROMO_LOOKS.has(look)
        ? COMMON_PROMO
        : EST_LOOKS.has(look)
          ? COMMON_EST
          : COMMON_FEW,
  ];
}
export function isReferenceLook(look: string): look is ResearchLook {
  return look in DESIGNS;
}
/** 기법이 주인공 구도를 정하는 것 — 업종 규칙의 주인공·사진 방향 줄을 넣지 않는다 (예: 질감 접사인데 "얼굴 35~45%"가 덮지 않게) */
export const OWN_FRAMING: ReadonlySet<string> = new Set<ResearchLook>([
  "macro",
  "bodycrop",
  "triptych",
  "glyph",
  "riso",
  "popcollage",
  "scrapbook",
  "datebig",
  "callout",
  "infopanel",
  "promohero",
  "promolist",
  "promoband",
  "estcard",
  "estface",
  "estprice",
  "eststill",
  "estcare",
  "estquiet",
]);
/** 영어 한 단어를 쓰는 기법 (분석의 copy.word) */
export const WORD_LOOKS: ReadonlySet<string> = new Set(["studio", "retro", "serif"]);
/** 필름·인쇄 입자 */
export function referenceGrain(look: ResearchLook): number {
  return look === "riso"
    ? 12
    : look === "mono"
      ? 12
      : look === "scrapbook" || look === "diner"
        ? 6
        : 0;
}
