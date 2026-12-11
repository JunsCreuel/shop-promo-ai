import "server-only";
import type { IndustryId } from "@/components/auto-banner/brief";

/**
 * 업종별 디자인 규칙 → 그림 지시 (2026-11-22 사용자 "구글 문서에 각 분야에 맞게 어떤 디자인이 나와야 하는지, 어떤 형식이어야 하는지 정리해 뒀잖아, 그걸 프로모에 적용").
 * 근거 = 밤샘 리서치 문서 "PROMO 업종별 디자인 리서치 2026-11-22" (docs/agents/consult-2026-11-22-overnight.md 에 요약):
 *   2-x-3 업종 규칙 (주인공·각도·화면 비율, 팔레트 3, 글꼴 짝, 상황별 위계) · 2-x-5 AI 티 신호 · 5-5 업종별 사진 지시 · 2-4-6 새 기법.
 * 레퍼런스의 그림·문구·가게 이름은 옮기지 않는다 (짜임·숫자 규칙만). 고를 수 있는 디자인(피할 기법·새 기법)은 화면 쪽 fullEngine INDUSTRY_AVOID·EXTRA.
 * 서버에만 둔다 (지시문은 손님 화면 코드에 나가지 않음).
 */
type Rules = {
  /** 주인공: 무엇을, 어떤 각도로, 화면 몇 % */
  hero: string;
  /** 칸마다 다른 사진 방향 (같은 메뉴라도 4칸이 다르게 보이게, 리서치 5-5) */
  photo: string[];
  /** 팔레트 3가지 (칸마다 돌아가며) */
  palettes: string[];
  type: string;
  /** 이 업종에서 AI 티로 읽히는 것 */
  tells: string;
  /** 상황 key → 크기 순서 (1 이 가장 큼) */
  hierarchy: Record<string, string>;
};

/**
 * 음식점: 주문한 음식만 그린다 (2026-11-28 대표 "닭볶음탕집에 단무지가 나오나? 굳이 없어도 될 오브제" · 라멘 고기·달걀이 그릇 밖 숟가락 위에 · 된장찌개 둘레에 고추가 둥둥).
 * 반찬은 제공 품목이라 주문에 없으면 그리지 않는다 (카피·디자인 기준집 5장 "주문에 없는 제공 품목을 추가하지 마세요"). 정식·백반·한상·세트만 밥과 반찬 몇 개.
 */
/** 사진 먼저 사진 · 사장님 사진이 주인공일 때 (2026-11-28 팀장 점검: 달걀 없는 사진을 골랐는데 포스터에 노른자가 생김) */
export const FOOD_PHOTO_ONLY =
  "Show only the food that is in the given photo: add no topping, garnish, side dish or other food that is not in it, nothing scattered around the dish and nothing floating in the air.";

export const FOOD_ONLY_ORDERED =
  "Draw only the dish the texts are about, served in its own bowl or plate. No side dishes, rice, drinks, sauces or other food unless the texts name them, or the menu is a set meal (정식, 백반, 한상, 세트) — then only a bowl of rice and two or three small side dishes usually served with that meal in Korea. No toppings or garnish that neither the texts nor the dish description name. Every topping and garnish stays in the bowl or on the plate: nothing is taken out of the dish and laid on a spoon, chopsticks or the table, nothing is scattered around the dish, and nothing floats in the air.";

const RULES: Partial<Record<IndustryId, Rules>> = {
  skin: {
    hero: "Hero for a skin-care studio: an adult Korean model photographed like a premium skincare campaign, the face and neckline in a 3/4 profile or with eyes closed, cropped above the shoulders, hydrated luminous skin that is retouched but still real, about 35-45% of the poster (up to 70% if the photo fills the poster). Never show devices, syringes or ampoule close-ups (they read as medical).",
    // 2026-11-22 실제 사이트 피부 4장이 모두 "눈 감은 얼굴 + 관리사 손" 같은 장면 → 칸마다 구도(거리·높이)가 확실히 다르게, 모두 사람이 주인공
    // 2026-11-24 사용자 피부 에스테틱 레퍼런스 5장(시장가 29,000~160,000원): 모델 상반신 뷰티 컷이 기본 — 첫 칸에
    photo: [
      "a beauty portrait of the face, neck and bare shoulders, looking softly at the camera or slightly away, one hand lightly touching the cheek, luminous natural skin on a plain light background",
      "a 3/4 profile close-up of the face and neckline in soft window light, eyes closed, no hands in frame",
      "seen from directly above: the client lying on the bed, the therapist's hands resting lightly on her cheeks",
      "a macro close-up of the cheek and jawline with a little cream on the therapist's fingertips, the face partly out of frame",
      "a wider calm shot of the client resting under a folded towel with the soft treatment room behind (no devices)",
    ],
    // 같은 레퍼런스: 비쌀수록 색이 적다 (16만 원 = 피치 베이지 + 짙은 초록 하나). 버건디 로즈 = 굵은 제목 + 로즈 상자 반전 글씨 계열
    // 2026-12-04 에스테틱 레퍼런스 세트: 한 가지 색을 과감하게 (연한 베이지만 쓰면 밋밋 — 대표 "되게 별로네")
    palettes: [
      "mauve rose: background #B67E84, darkest tone #5B1F31, text #FFFFFF, panels #FFFFFF",
      "smoky blue grey: background #66788A, darkest tone #253241, text #FFFFFF, panels #F4F6F8",
      "sage green: background #8BA392, darkest tone #27402F, text #FFFFFF, panels #FFFFFF",
      "wine: background #5C1F2B, darkest tone #3A0F19, text #F8ECE6, panels #FBF3EF",
      "warm greige: background #C9B8A8, darkest tone #4A3427, text #3B2B22, panels #FFFFFF",
    ],
    type: "Headline in an extra-bold, modern Korean gothic with tight spacing, against light small supporting lines; an English word may be in an elegant high-contrast serif. Price lists align like a designer's table: names left, prices right-aligned in one column, extra-bold and larger than the names, rows separated by hairlines. Strict alignment and generous margins.",
    tells:
      "plastic poreless skin or heavy gloss, laser lines or hologram grids over the face, floating 3D water drops or gel blobs, sparkles and glow on everything, a perfectly symmetric ageless average face, pink-to-mint rainbow gradients",
    hierarchy: {
      welcome:
        "the discount rate or discounted price → a short first-visit headline → the treatment name → the dates → the shop name once at the bottom",
      new: "the treatment name → one line describing the feeling (no promised effects) → the price → the shop name",
      season:
        "a seasonal keyword (an English serif word is fine) → the treatment name → the prices → the dates",
      membership: "the price tiers by amount → the headline → small notes",
      staff:
        "the person's photo (about half the poster) → the name → one line of career → how to book",
      anniversary: "the offer → the occasion → the treatment → the dates",
      move: "the opening or new-address date → the offer → the location",
    },
  },
  nail: {
    hero: "Hero for a nail or lash studio: the finished result on a real hand — the back of the hand slightly angled, four or more fingers in frame, about 40-50% of the poster; for several designs, equal cells of 10-15% each (3 to 6 cells). Bottles and tools are never the hero (one small prop at most). For lashes, a close-up of the eye area from brow to cheekbone, 60-100%. For waxing, prefer text and simple icons over body photos.",
    photo: [
      "fingers gathered softly together, nails toward the camera",
      "a hand holding a warm cup, nails clearly visible",
      "a hand holding a single flower stem",
      "a macro close-up of two nails showing the art detail",
    ],
    palettes: [
      "nude pink: background #F3E1DC, accent #C8858F, text #5A3A3A, panels #FFFFFF",
      "lavender: background #E3E2F3, accent #8E9BD0, text #2C3566, panels #FFFFFF",
      "off-white mono: background #F4EFE6, text #1A1A1A, accent #B9A58F",
    ],
    type: "Headline in a heavy Korean display gothic or an elegant Korean serif, or an English serif; body in a clean Korean gothic; a month number may be a large English serif numeral.",
    tells:
      "six fingers, bent joints or melting nail tips, every nail copied with the identical shape, floating polish bottles or paint drops, rubbery skin with no wrinkles, eyelashes spaced like comb teeth",
    hierarchy: {
      art: "the nail photos → the month → each design's price → the dates and booking",
      sale: "the sale price → the service name → the original price with a strike-through → the dates",
      welcome: "the discount → the service → how to book",
      membership: "the top-up amounts and bonus table → the headline → small notes",
      season: "the hand photo with the color name → the season word → the price",
      staff:
        "the designer's photo (about half the poster) → the name → the services they are best at → how to book",
    },
  },
  hair: {
    hero: "Hero for a hair salon: a model whose face is clearly visible, 3/4 profile or the head slightly turned, cropped from the top of the head to the collarbone so the whole hair length shows, about 45-60% of the poster. Never hair alone in close-up. For men's cuts, a side view that shows the side and back lines.",
    photo: [
      "a 3/4 profile with the hair falling over one shoulder",
      "a side view showing the cut line and volume",
      "the back view of the hairstyle with the face turned slightly toward the camera",
      "the model in front of a salon mirror, soft daylight",
    ],
    palettes: [
      "warm greige: background #E9E4DC, accent #4E5A3C, text #2A2A2A, panels #FFFFFF",
      "mocha: background #E6D9CC, accent #7A5C48, text #3B2A22, panels #FFFFFF",
      "black and gold (men, premium): background #111111, accent #C9A24A, text #F5F2EC",
    ],
    type: "Shop name or keyword in an English serif; headline in a Korean serif or a bold Korean gothic; body in a clean Korean gothic; price numbers aligned in tabular figures. Handwriting for one line only.",
    tells:
      "hair as one smooth plastic mass with melting tips, two identical idol-like models facing front, hair edges blurring into the background, pink-purple gradient numbers with sparkles, impossible neon dye colors, many floating scissors or comb icons",
    hierarchy: {
      sale: "the discount rate → the service name → the model photo → the dates → the shop name",
      new: "the model photo showing the result → the service name → one line of description → the price",
      welcome: "a coupon-like discount → the eligible service → how to book",
      season: "a large model photo → the style name → the price",
      membership: "the top-up amounts and benefits table → the headline → small notes",
      staff:
        "the designer's face (about half the poster) → the name and title → two or three signature services → how to book",
    },
  },
  food: {
    // 2026-11-28 대표 "닭볶음탕집에 단무지가 나오나? 굳이 없어도 될 오브제" · "라멘 고기·달걀이 그릇 밖 숟가락 위에" · "된장찌개 둘레에 고추가 둥둥"
    hero: "Hero for a restaurant: the real dish, large — at least half of the poster for a single menu item, and it may be cropped 5-10% by the bottom edge. Choose the camera angle from the dish's shape: deep soups, stews and rice bowls at a 45-degree front angle showing the bowl rim and the broth level (no steam, or only a faint wisp); flat dishes (bibimbap, platters, a full table spread) from directly above; tall items (burgers, sandwiches, drinks) at eye level.",
    // 2026-11-25 실제 자영업자 피드백 "튀김·라멘 국물이 너무 AI 같다": 김·녹는 치즈를 시키지 않고, 실제 식당 사진처럼
    photo: [
      "a 45-degree view of the bowl showing the real broth surface with a thin film of fat, no steam",
      "an overhead view of the dish on a plain table",
      "a close-up of the real texture (the grain and fat of the meat, uneven noodle strands, crumbs of the batter)",
      "a hand lifting one bite with chopsticks straight out of the bowl, held just above it",
    ],
    palettes: [
      "Korean dark: background #2A1E16, warm cream text #E8D3A6, red price accent #C8102E, white details",
      "warm solid for soups and noodles: background #F6D7C3 or #E8A54B, text #3A1F1A, white panels",
      "brick block for stir-fries and spicy food: background #B23A1E, text #FFFFFF, yellow accent #F5C518",
    ],
    type: "For Korean food, a brush-calligraphy style or heavy Korean display headline with a clean Korean gothic body; for western or brunch dishes, an elegant Korean serif with a clean gothic. Price numbers in an extra-bold gothic.",
    tells:
      "side dishes or garnish that do not exist, odd chopstick counts or directions, food edges melting or blurry, every dish lit with the same orange golden-hour light, steam billowing like smoke, real brand bottles or cans, menu boards filled with fake Korean letters, an overseas black-and-orange flyer look with a 50% badge, fried pieces that are all the same perfect golden color and shape with spiky coral-like batter and a wet lacquered oil shine, a paint-like opaque or glossy broth, plastic chashu or meat with no fibers, neon-colored toppings, perfectly uniform noodles, a food-model or 3D-render look",
    hierarchy: {
      new: "the dish photo → the menu name → the price → a short description → the shop name",
      sale: "the sale price with the original price struck through → the dish photo → the menu name → the dates",
      lunch:
        "the serving hours (office workers read the time first) → two or three menu items with prices → the headline",
      group:
        "the number of people and the course price → an overhead table spread → the booking phone → small condition chips (rooms, parking)",
      open: "the opening date → the signature dish photo → the opening offer → the location",
      season: "a season word with the dish → a limited-time mark → the price",
      delivery:
        "how to order (delivery, phone, takeout discount) → the signature dish → minimum order and delivery hours",
    },
  },
  cafe: {
    hero: "Hero for a cafe or bakery: drinks at eye level with the glass texture, ice and layers visible, the glass about 50-60% of the poster's height; latte art from 45 degrees above; cakes and desserts at 30-45 degrees with a cut slice showing the cross-section in front; bread from above or 45 degrees, several pieces.",
    photo: [
      "the drink at 45 degrees in soft window light",
      "a cake or bread cut to show its cross-section",
      "a hand holding the cup",
      "the item on a counter with a softly blurred display case behind",
    ],
    palettes: [
      "rose: background #F2D6D3, accent #8E2A3A, white",
      "matcha and cream: background #E9EFE0, accent #5E7A3A, wood brown #8C6A4A, cream #F4EFE6",
      "cake red: background #9E1B22, gold #E8C77A, white",
    ],
    type: "Season or menu names may use an English serif; Korean headline in a serif or a clean gothic; a script face for one word only (spelled correctly). Prices in a semibold gothic with a small won sign.",
    tells:
      "identical perfect ice cubes repeated, straws piercing the glass or splitting in two, real franchise cup logos, over-glossy dripping cream or syrup, fruit floating in the air with splashing drops, misspelled English script words",
    hierarchy: {
      new: "the drink photo → the menu name → the price → one line of description → the season dates",
      limited: "the dessert photo → the limited quantity and dates → the name and price",
      sale: "the offer (1+1, 20%) → the eligible menu → the condition (takeout etc.) → the dates",
      open: "the opening date → the signature menu photo → the opening offer",
      order: "the cake photo → the booking deadline → prices by size → how to book",
      goods: "the product photo → the name and tasting notes → the price",
      stamp: "the number of stamps and the reward → the shop name → small notes",
    },
  },
  fitness: {
    hero: "Hero for a fitness, pilates or yoga studio: a person in motion with the whole body visible from fingertips to toes, about 45-55% of the poster. Equipment alone is weak. For an instructor introduction, the upper body plus the name and one or two qualifications.",
    photo: [
      "a full-body pose in motion in soft daylight",
      "a close crop of one body part in the movement (hands, feet on the reformer, the line of the spine)",
      "a row of equipment in window light with one person training",
      "a low angle of the movement with lots of clean floor and wall",
    ],
    palettes: [
      "pilates beige: background #EDE3D6, accent #6B4F3A, white",
      "yoga sage: background #E6EBE0, accent #5E7A5A, text #2E2E2A",
      "gym dark: background #111111, one neon accent #E8FF3A, white",
    ],
    type: "Studio name in a large serif or a condensed bold gothic; body in a clean Korean gothic.",
    tells:
      "overly muscular plastic bodies, before/after body comparisons, an overseas black-and-teal gym template look",
    hierarchy: {
      membership: "the price cards by number of months → the headline → the dates",
      trial: "the trial price (or free) → the class photo → how to sign up",
      staff: "the photo → the name → qualifications",
      challenge: "the dates and the reward",
    },
  },
  academy: {
    hero: "Hero for an academy: a desk with books and stationery, or a child seen from behind (no faces), or a finished work or simple chart; no fake chalkboard writing or formulas.",
    photo: [
      "a tidy desk with open books and pencils from above",
      "a child seen from behind at a desk, face not visible",
      "a simple flat illustration of school items",
    ],
    palettes: [
      "calm navy: background #F4F1EA, accent #23395D, text #1B2433",
      "fresh green: background #EEF3E6, accent #3F7A4A, text #22301F",
    ],
    type: "A clean bold Korean gothic headline and a clean gothic body.",
    tells:
      "idol-like smooth student models, nonsense chalkboard writing or formulas, broken letters on name tags",
    hierarchy: {},
  },
  store: {
    hero: "Hero for a flower or clothing shop: for flowers, one bouquet including its wrapping and ribbon, 50-60% of the poster (held in hands shows its size); for clothing, the item being worn (with the face, or from the neck down), 60-70%; racks and shop interiors only for new-arrival notices.",
    photo: [
      "the bouquet seen from above on a table",
      "hands wrapping the bouquet",
      "the clothing worn, seen from behind",
      "a close-up detail of folded clothing or the wrapping texture",
    ],
    palettes: [
      "soft blush: background #F4E4E1, accent #A8505E, text #3A2A2A",
      "clean ivory: background #F5F1EA, accent #2B2B2B, detail #B9A58F",
    ],
    type: "A small elegant serif with a clean gothic; one big repeated word only for a sale.",
    tells:
      "petals repeated with identical shapes, stems coming from nowhere, overly glossy roses and ribbons, odd stitching or button counts on clothes, wrong finger counts",
    hierarchy: {
      new: "the photo → the arrival date → the product name",
      sale: "the discount rate → the dates → the photo",
      occasion: "the booking deadline → the signature product and price",
      class:
        "the date and time → the number of people and the price → a photo of the finished work",
    },
  },
};

/**
 * 헬스장·PT (2026-11-24 사용자 헬스장 레퍼런스 6장 "이런 게 헬스장 55,000원짜리 디자인" — 짜임만, 문구·숫자·이름·그림은 옮기지 않음).
 * 같은 업종이라도 필라테스·요가는 위 fitness(밝고 차분), 그 밖의 헬스장은 이쪽(어두운 헬스장 + 극적인 빛 + 강조색 하나).
 */
const GYM: Rules = {
  hero: "Hero for a gym or personal-training studio: one fit, athletic adult with real, well-defined muscles and natural skin texture (never waxy or plastic), mid-exercise (a deadlift, a dumbbell curl, a kettlebell press) or standing confidently, about 45-60% of the poster, lit by dramatic top light or rim light against a dark, dim gym; the person may stand in front of part of the big headline for depth.",
  photo: [
    "a deadlift with the barbell just off the floor, low front angle, a hard spotlight from above",
    "a dumbbell curl in three-quarter view with strong side rim light",
    "seen from behind holding a kettlebell, the back lit by a hard side light",
    "standing confidently facing the camera in front of dim weight racks, light from above",
  ],
  palettes: [
    "black and red: background #0E0E0E, accent #E3262E, text #FFFFFF",
    "black and yellow: background #121212, accent #FFD21F, text #FFFFFF; one key line may sit in black on a solid yellow box",
    "charcoal and hot orange: background #16120F, accent #FF7A1A, text #FFFFFF, a warm glow rising from below",
  ],
  type: "Headline in a huge extra-bold condensed Korean gothic in short stacked lines, often slanted, white with the key words in the accent color; a rough grunge or brushed-metal texture is allowed on the biggest headline only. The main price very large in the accent color, an original price small with a strike-through. Body in a clean bold Korean gothic; short benefit lines may sit in small boxes or rows with check marks (never step numbers). A solid black footer band for the shop name.",
  tells:
    "waxy plastic skin or impossible muscles, extra fingers, warped barbells, plates or dumbbells, before/after body comparisons, step numbers or badges with numbers that are not in the texts, piling up effects (use one: sparks, light streaks or a top spotlight), an overseas black-and-teal template look",
  hierarchy: {
    membership:
      "the main price (per month or for the period) → the headline → the benefits → the dates",
    trial: "the trial price (or free) → the headline → how to sign up",
    pt: "the discounted price → the headline → the benefits",
    staff: "the photo → the name → qualifications",
    challenge: "the headline → the dates and the reward",
  },
};
/** 헬스·필라테스·요가 가운데 필라테스·요가 (업종 설명·넣을 글에 그 말이 있으면) — 아니면 헬스장 규칙 */
const STUDIO_WORDS = /pilates|yoga|barre|필라테스|요가|바레/i;
export function fitnessKind(hint: string): "studio" | "gym" {
  return STUDIO_WORDS.test(hint) ? "studio" : "gym";
}

/**
 * 음식은 실제 식당 사진처럼 (2026-11-25 실제 자영업자 피드백 "튀김·라멘 국물이 너무 AI 같다").
 * 튀김·국물은 메뉴 말(사장님 글 + 분석의 주인공 설명)로 알아보고 한 줄씩 더한다 — 이 두 가지가 AI 티가 가장 크게 남.
 */
const FOOD_REAL =
  "Make the dish look like a real photo taken in this restaurant by a food photographer, not a 3D render, a plastic food model or a too-perfect composite: true-to-life colors (not over-saturated), soft natural or warm shop light, real tableware, and small natural imperfections in the food itself (slightly uneven cuts and pieces). Around the dish everything is clean, dry and plain.";
// 영어 "fried" 는 튀긴 것만 (볶음밥 fried rice · 볶음 stir-fried 는 빼고)
const FRIED_WORDS =
  /튀김|돈까스|돈가스|까스|치킨|가라아게|텐동|탕수육|후라이드|고로케|deep[- ]?fried|(?<!stir[- ])fried (?:chicken|shrimp|squid|fish|pork|dumplings?)|tempura|katsu|cutlet|karaage|croquette/i;
const FRIED_REAL =
  "Fried food: a crisp, dry, uneven golden-brown batter with small crumbs and slightly darker edges, every piece a little different in shape and size, only a little natural oil shine (never wet, glossy or lacquered), a few loose crumbs on the paper or plate.";
const BROTH_WORDS =
  /라멘|라면|우동|소바|국밥|국수|칼국수|쌀국수|탕|찌개|전골|짬뽕|ramen|udon|soba|pho|soup|broth|stew|noodle|hot ?pot/i;
const BROTH_REAL =
  "Soup and noodles: a natural broth color with a thin film of fat and small oil droplets on the surface (never paint-like or glossy), toppings sliced unevenly with real fibers and fat in the meat, noodles in natural irregular strands, no steam or only a faint wisp, a real bowl.";
/**
 * 음식 주인공 설명에서 김 말을 뺀다 (2026-11-25 라멘 시험: 분석이 "steaming bowl of ramen" 이라 써서 "김 없이" 줄과 부딪혀 김이 남음).
 */
export function plainFoodSubject(subject: string): string {
  return subject
    .replace(/\b(?:steaming|steamy|piping[- ]hot|smoking[- ]hot)\b[\s,]*/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** 음식 실사 줄 (포스터 업종 규칙 · 사진 먼저 단계가 같이 씀) */
export function foodRealLines(text: string): string[] {
  return [
    FOOD_REAL,
    FRIED_WORDS.test(text) ? FRIED_REAL : "",
    BROTH_WORDS.test(text) ? BROTH_REAL : "",
  ].filter(Boolean);
}

/** 모든 업종 공통 AI 티 (리서치 4장 · 5-4, 2026-12-08 대표가 준 "조잡한 AI 디자인 골라내기" 목록에서 빠졌던 것 더함) */
const COMMON_TELLS =
  "the same orange golden-hour light on everything, a perfectly centered symmetric layout, background blur for no reason, sparkles, lens flare and glow everywhere, rainbow or multi-color gradients, meaningless emoji or icons filling every empty spot, every text the same size, texts crammed against the edges with no breathing room";

/** 주인공이 사람(얼굴·손·몸)인 업종 — "다른 사람은 넣지 말 것" 줄을 고를 때 */
const PERSON_HERO: ReadonlySet<IndustryId> = new Set(["skin", "nail", "hair", "fitness"]);
export function industryHasPerson(industry: IndustryId | "" | undefined): boolean {
  return Boolean(industry && PERSON_HERO.has(industry));
}

/**
 * 한 칸의 업종 규칙 줄. variant = 몇 번째 칸 (다시 받기면 더 큰 수) — 칸마다 팔레트·사진 방향을 돌려 4칸이 서로 다르게 보이게 (리서치 4칸 규칙 2번).
 * 사장님 사진이 있거나 사람 소개면 주인공·사진 방향은 넣지 않는다 (그 사진·그 사람을 그대로 씀). 정보 안내면 주인공 줄 대신 상황 줄이 정한다.
 * 의료 업종은 따로 (의료 기법·MED_NO_PEOPLE).
 */
export function industryLines(
  industry: IndustryId | "" | undefined,
  opts: {
    situation?: string;
    variant?: number;
    photo?: boolean;
    person?: boolean;
    info?: boolean;
    medical?: boolean;
    /** 업종 설명 + 넣을 글 (헬스장인지 필라테스·요가인지) */ hint?: string;
    /** 분석이 쓴 주인공 설명 (음식이 튀김·국물인지) */ subject?: string;
  },
): string[] {
  const r =
    industry === "fitness" && fitnessKind(opts.hint ?? "") === "gym"
      ? GYM
      : industry
        ? RULES[industry]
        : undefined;
  if (!r || opts.medical) return [];
  const v = Math.max(0, Math.floor(opts.variant ?? 0));
  const key = opts.situation?.split("-").slice(1).join("-") ?? "";
  const order = key ? r.hierarchy[key] : undefined;
  const ownHero = !opts.person && !opts.photo && !opts.info;
  return [
    "Industry rules, from research on real Korean shop posters in this industry. Where they differ from the earlier lines about how the hero is shown (what, angle, size), follow these; keep the technique's own layout and background: if the technique asks for a plain, studio or flat color background with no scenery, leave out any table, surface or setting named below.",
    ownHero ? r.hero : "",
    ownHero ? `Photo direction for this poster: ${r.photo[v % r.photo.length]}.` : "",
    `Color palette for this industry: ${r.palettes[v % r.palettes.length]}. Use these tones wherever the technique asks for a background, panel or text color taken from the product, unless they clash with the product; if the technique names its own fixed colors, keep the technique's. Three or four colors in total; the product keeps its real colors.`,
    // 주문한 음식만 (2026-11-28 대표) — 주인공 줄이 없는 짜임(정보형·글자형)에도. 사장님 사진(사진 먼저 사진 포함)이 있으면 그 사진에 있는 음식만
    industry === "food" ? (opts.photo ? FOOD_PHOTO_ONLY : FOOD_ONLY_ORDERED) : "",
    ...(industry === "food" ? foodRealLines(`${opts.hint ?? ""} ${opts.subject ?? ""}`) : []),
    `Type: ${r.type}`,
    // 크기만 (2026-11-28 신메뉴 컬러 블록 "메뉴 이름 → 가격" 순서대로 제목 밑에 가격을 또 그림)
    order
      ? `Size order, largest first: ${order}. These are sizes only, not positions: every text still appears once, where the technique places it.`
      : "",
    `Avoid these signs of AI images: ${r.tells}, ${COMMON_TELLS}.`,
  ].filter(Boolean);
}

/** 테스트용: 규칙이 있는 업종 */
export const INDUSTRY_RULE_IDS = Object.keys(RULES) as IndustryId[];
