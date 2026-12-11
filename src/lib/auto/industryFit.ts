/**
 * 자유 디자인의 업종별 틀 (2026-11-20 사용자 "디자인을 템플릿화하지 말고 AI 에게 자율성을 — 다만 업종별로 어울리는 것·어울리지 않는 기준을 둬서
 * 제약을 주고 그 틀 안에서 설계하게"). 기법을 하나 정해 주지 않고, 업종마다 어울리는 분위기·색·글씨·짜임과 피할 것만 준다.
 * 사실(가게 이름·가격·날짜·전화)은 여기서 다루지 않는다 — 글자 검사가 그대로 지킨다.
 * 업종 이름은 분석이 정한 영어(korean bbq restaurant 등)나 한글 업종이 들어온다.
 */

export type IndustryFit = { id: string; match: RegExp; suits: string[]; avoid: string[] };

const FITS: IndustryFit[] = [
  {
    id: "cafe",
    match: /cafe|coffee|bakery|dessert|cake|bread|카페|커피|베이커리|빵|디저트|케이크/,
    suits: [
      "warm, airy, seasonal moods",
      "soft natural light and close-up texture of the drink or bake",
      "tone-on-tone color taken from the product",
      "a clean gothic or a gentle handwritten headline",
      "generous white space, a few fresh ingredients as props",
    ],
    avoid: [
      "loud discount-flyer look with starbursts and many badges",
      "dark heavy backgrounds that make food look cold",
      "neon or glitch effects",
      "more than three decorations",
    ],
  },
  {
    id: "food",
    // 2026-11-25 실제 자영업자 "튀김·국물이 너무 AI 같다": 예전 "steam, sizzle and glossy close-ups" → 실제 식당 사진 같은 질감
    match:
      /restaurant|food|chicken|burger|pizza|bbq|korean|noodle|soup|gukbap|pub|\bbar\b|식당|음식|치킨|버거|피자|고기|국밥|분식|주점/,
    suits: [
      "appetizing, generous, energetic moods",
      "real, appetizing close-ups of the dish's texture, like a photo taken in the restaurant (no billowing steam or wet glossy shine)",
      "warm saturated reds, oranges, yellows or deep wood tones",
      "a bold, heavy headline that reads from across the street",
      "the dish very large, near the viewer",
    ],
    avoid: [
      "cold blue or grey palettes",
      "pastel, dreamy or luxury-cosmetic styling",
      "tiny food lost in empty space",
      "thin delicate serif headlines",
    ],
  },
  {
    id: "beauty",
    match:
      /skin|aesthetic|spa|nail|lash|brow|beauty|waxing|피부|에스테틱|관리|네일|속눈썹|뷰티|왁싱/,
    suits: [
      "calm, clean, refined moods",
      "soft diffused light and smooth textures (stone, water, linen, petals)",
      "muted neutrals, blush or sage with one gentle accent",
      "an elegant serif or a light modern gothic",
      "plenty of breathing room",
    ],
    avoid: [
      "before-and-after comparisons or medical-looking imagery",
      "loud red sale starbursts and crowded badges",
      "heavy black display type",
      "neon, comic or cartoon styles",
    ],
  },
  {
    id: "hair",
    match: /hair|barber|salon|헤어|미용실|바버/,
    suits: [
      "stylish, editorial fashion-magazine moods",
      "a model with the hairstyle, face visible, styled like a lookbook",
      "a confident palette: monochrome with one accent, or warm neutrals",
      "a sharp modern gothic or a fashion serif",
      "asymmetric, magazine-like layouts",
    ],
    avoid: [
      "hair alone, wigs or hairpieces as the hero",
      "cute pastel kids' styling",
      "clip-art scissors and combs scattered around",
      "crowded discount-flyer layouts",
    ],
  },
  {
    id: "fitness",
    match: /fitness|gym|pilates|yoga|crossfit|boxing|헬스|필라테스|요가|운동|복싱/,
    suits: [
      "strong, dynamic, motivating moods",
      "strong directional light, diagonal lines and movement",
      "high contrast: deep tone plus one vivid accent",
      "a heavy condensed headline",
      "a person mid-movement or the equipment large and close",
    ],
    avoid: [
      "soft pastel dreamy styling",
      "food or cafe props",
      "small cramped figures",
      "ornate serif type",
    ],
  },
  {
    id: "academy",
    match: /academy|school|tutor|class|lesson|english|math|학원|교습|과외|레슨|교실/,
    suits: [
      "trustworthy, clear, bright moods",
      "organized grid layouts with clear hierarchy",
      "clean blues, greens or a bright friendly accent on white",
      "a clear bold gothic",
      "simple, honest icons or study objects (books, notes)",
    ],
    avoid: [
      "luxury, nightlife or food styling",
      "chaotic collages",
      "childish clip-art for adult classes",
      "fake score or ranking graphics",
    ],
  },
  {
    id: "flower",
    match: /flower|florist|plant|garden|꽃|플라워|화원|식물/,
    suits: [
      "romantic, seasonal, natural moods",
      "soft daylight and petals in close-up",
      "colors taken from the bouquet",
      "an elegant serif or delicate handwriting",
      "asymmetric arrangements with breathing room",
    ],
    avoid: [
      "heavy black display type",
      "neon or tech styling",
      "crowded sale badges",
      "artificial plastic-looking flowers",
    ],
  },
  {
    id: "pet",
    match: /pet|dog|cat|grooming|animal|vet|반려|애견|강아지|고양이|펫|미용/,
    suits: [
      "friendly, warm, playful moods",
      "a cute, clean, freshly groomed animal as the hero",
      "warm creams, soft yellows or a cheerful accent",
      "a rounded friendly headline",
      "simple shapes and a little playful hand-drawn touch",
    ],
    avoid: [
      "dark or aggressive styling",
      "medical or clinical imagery",
      "too many stickers",
      "realistic gore or injuries",
    ],
  },
  {
    id: "clinic",
    match: /clinic|hospital|dental|medical|doctor|pharmacy|oriental|병원|의원|치과|한의원|약국/,
    suits: [
      "calm, trustworthy, clean moods",
      "white space and clear structure",
      "soft blues, greens or teal on white",
      "a clean modern gothic",
      "simple schematic illustrations or the treatment space",
    ],
    avoid: [
      "discount starbursts, free or event bait wording",
      "before-and-after or exaggerated results",
      "realistic organs, blood or surgery",
      "party or nightlife styling",
    ],
  },
];

const GENERAL: IndustryFit = {
  id: "general",
  match: /$^/,
  suits: [
    "clear, confident, modern moods that fit the product",
    "one strong idea instead of many",
    "colors taken from the product",
    "a clean modern gothic headline",
    "the product large and close",
  ],
  avoid: [
    "clip-art and stock icons scattered around",
    "more than three decorations",
    "neon or glitch effects unless the shop is about nightlife",
    "tiny products lost in empty space",
  ],
};

export function industryFit(industry: string): IndustryFit {
  const i = (industry ?? "").toLowerCase();
  return FITS.find((f) => f.match.test(i)) ?? GENERAL;
}

/** 자유 디자인 지시문: 짜임은 AI 가 고르고, 업종에 어울리는 것 안에서, 피할 것은 금지 */
export function fitDesign(industry: string): string[] {
  const f = industryFit(industry);
  return [
    "Design freedom: you are the art director of a top Korean advertising design studio. There is NO template: invent the layout, typography, composition and one strong visual idea yourself, the way a designer would for this exact shop and message. Choose any technique you think fits best (photographic, graphic, typographic, layered, minimal…).",
    `Suits this kind of shop: ${f.suits.join("; ")}. Stay inside these limits.`,
    `Never use for this kind of shop: ${f.avoid.join("; ")}.`,
    "Commit to ONE clear idea and execute it with care; at most three decorations in total. The product (or the person or information the poster is about) is the hero, large and close.",
    "Reading order still matters: a passer-by must get the headline, the hero and the price in two seconds.",
    "Typefaces: at most two. Never break a Korean word across two lines.",
    "Every number in these instructions is guidance for you, never text: do not print any of them.",
  ];
}
