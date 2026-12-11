import "server-only";
import { WEB_LOOKS, WEB_REAL_LOOKS } from "@/components/admin/fullDraft";
import type { WebEvent, WebLook } from "@/components/auto-banner/webEvents";
import type { WebGoods } from "@/components/auto-banner/webGoods";
import { FOOD_ONLY_ORDERED, FOOD_PHOTO_ONLY, foodRealLines } from "./industryDesign";

/**
 * 웹배너 그림 지시 (P-027, 2026-12-01 대표 "보통 웹배너라 하면 이벤트, 온라인 사업자, 쇼핑몰 광고").
 * 디자인 틀 · 이벤트마다 주인공 줄 · 상품 종류(패션 · 뷰티 · 식품 · 카페 · 생활)마다 주인공 · 소품 · 색 · 글꼴. 업종 규칙은 쓰지 않는다.
 * P-030 (2026-12-01 대표 레퍼런스 세트 웹배너 203장 · "포스터는 상용화 수준인데 웹배너는 왜 이래?"): 3D 혜택 물건을 없애고 상품은 늘 실사 —
 * 레퍼런스에 3D 물건은 0장, "만들지 말 것"(X)에 광택 3D. 근거 = docs/design/web-banner-refs/README.md "P-030 레퍼런스 세트" 장.
 * 짜임 근거 = docs/design/web-banner-refs/README.md (대표 레퍼런스 9장, 문구 · 브랜드 · 숫자는 옮기지 않음), 약속 = docs/agents/round1/P-027-web-banner.md.
 * 서버에만 둔다 (지시문은 손님 화면 코드에 나가지 않음).
 */
type Q = (t: string) => string;

export function isWebLook(look: string | undefined): look is WebLook {
  return ([...WEB_LOOKS, ...WEB_REAL_LOOKS] as readonly string[]).includes(look ?? "");
}

/** 혜택 숫자 줄 찾기: %, N+N, 쿠폰 · 적립 금액 (판매가 · 정가 줄은 빼고) */
const NUM = /\d\s*%|\d\s*\+\s*\d|\d[\d,]*\s*(?:원|P\b|포인트)/;
export function benefitText(texts: string[], price = "", was = ""): string {
  return texts.find((t) => NUM.test(t) && t !== price.trim() && t !== was.trim()) ?? "";
}

/** 이벤트 주인공 줄 (가게 상황의 situationLines 대신) */
export function webEventLines(ev: WebEvent, texts: string[], q: Q, price = "", was = ""): string[] {
  if (ev.hero === "product")
    return [
      "The product is the hero of this banner: large, crisp and true to life, the first thing the eye lands on.",
    ];
  if (ev.hero === "info")
    return [
      "The event information is the hero: the headline large, then the period and what the customer receives as short, clear lines that read at a glance.",
    ];
  const num = benefitText(texts, price, was);
  return num
    ? [
        `The event benefit ${q(num)} is the hero: the largest, boldest element after the headline (if the headline is that text, the headline is the hero), in the accent color. Show it once; never add another number, percentage or amount.`,
      ]
    : [
        "There is no benefit number among the texts: do not draw any percentage, amount or 1+1 of your own.",
      ];
}

/** 단추 말 (사장님이 적었을 때만 단추 모양, 약속 4장) */
const CTA =
  /(?:보러\s*가기|바로\s*가기|구매하기|구경하기|받으러\s*가기|참여하기|신청하기|더\s*보기|확인하기|지금\s*받기|쿠폰\s*받기|다운로드)$/;
function ctaLine(texts: string[], q: Q): string {
  const cta = texts.find((t) => CTA.test(t.trim()));
  return cta
    ? `Draw ${q(cta)} as one small rounded button under the text group; it is the only button.`
    : "No buttons, arrows or button-like shapes: there is no call-to-action text.";
}

// 2026-12-01 대표 "웹배너도 초기 포스터처럼 ppt 템플릿처럼 나오고 있어 — 디자인적 요소를 가미" → 평평한 한 색 대신 빛이 번지는 같은 색 계열
const BG =
  "One background color family across the whole banner, never a flat fill: a soft tonal gradient of that color with gentle light falloff (a little brighter behind the hero); no scenery, room, table or floor.";
const BADGE =
  "If one given info line holds the benefit number, it may sit inside one round badge instead of in the list (still only once on the whole banner).";

/**
 * 상품은 늘 실물 사진 (2026-12-01 대표 레퍼런스 10 · 11 "이런 게 웹배너 광고야" → P-030 레퍼런스 세트: 모든 웹배너 틀).
 * 예전 3D 혜택 물건(쇼핑백 · 선물상자 · 쿠폰 · 동전)은 그리지 않는다.
 */
const REAL_PRODUCT =
  "The product is real product photography (true-to-life materials, labels kept blank or abstract, soft studio light), never a 3D render, a toy-like model or an illustration.";

const DESIGNS: Record<WebLook, (texts: string[], q: Q) => string[]> = {
  /** 글 + 상품 한쪽 (레퍼런스 06-1 · 06-2 · 06-5) */
  wbside: () => [
    "Technique: web event banner, text group beside the product.",
    BG,
    "Left side (about 55% of the width): one text group, left-aligned and vertically centered — the label text in a small rounded pill, then the headline very large in an extra-bold Korean gothic (at most two short lines) with one key word in the accent color, then the other short info lines small below it, and the period (dates) inside one small rounded pill at the bottom of the group.",
    "Right side (about 45% of the width): the hero large, about 80-95% of the banner's height, slightly breaking out past the top or the right edge, with a soft natural shadow.",
    BADGE,
  ],
  /** 가운데 제목 + 양옆 물건 (레퍼런스 08-1 · 08-2 · 05) */
  wbcenter: () => [
    "Technique: web event banner with a centered title.",
    BG,
    "Middle (about the central 50% of the width): the text group centered — the label text in a small rounded pill, then the headline huge in an extra-bold Korean gothic in two short stacked lines with one key word in the accent color, then every other given info line small below, stacked, each once (none left out).",
    "Left and right of the text group sit the visuals: the hero on one side (or split across both sides when it is a set of products), and on the other side, if it is empty, the same product from another angle or a few of its real props. Never a second, different product.",
    `${BADGE} The period (dates) may sit inside one star-shaped sticker.`,
  ],
  /** 반반 (레퍼런스 06-3 · 06-4 · 09-2) */
  wbsplit: (texts, q) => {
    const coupons = texts.filter((t) => /쿠폰/.test(t));
    return [
      "Technique: split web banner. The banner is divided into two parts side by side: one part (about 45-50% of the width) is a photograph of the hero filling its part edge to edge in soft, bright studio light; the other part is one solid color panel holding the text group, centered.",
      "Where the two parts meet, the color panel cuts into the photo with one small triangular notch at mid-height.",
      "Text panel: the label text in a small rounded pill, then the headline large in an extra-bold Korean gothic (at most two short lines), then the other info lines small below.",
      coupons.length >= 2
        ? `Show ${coupons.map(q).join(" and ")} each on its own coupon card (a rounded ticket with a small half-circle cutout on both sides), side by side in the text panel.`
        : "",
    ].filter(Boolean);
  },
  /** 할인 크게 (레퍼런스 10 쇼핑몰 소재: "~15%" · "UP TO 44% OFF" — 숫자만 아주 크게, 실물 상품 누끼 묶음, 흰 바탕 + 사선 색면 하나) */
  wbsale: () => [
    "Technique: web sale banner with a huge discount number.",
    "Background: white or a very light neutral, with one bold color shape cutting in from one side: a diagonal color plane or a large half circle (only one shape).",
    "One side (about 45% of the width): the text group, left-aligned — the label text small on top like an event name, then the line that holds the percentage or amount with its digits extremely large in an extra-bold sans and the rest of that line (words, signs) smaller, keeping every character of the line in its given order, then the other short lines small. The store name small in a top corner.",
    "Other side: the product as a neat group of the actual items as clean cut-outs, large, standing on or overlapping the color shape and reaching close to the edge.",
    REAL_PRODUCT,
    "If no given text holds a percentage or an amount, the headline takes the place of the big number.",
  ],
  /** 기획전 띠 (레퍼런스 11 뷰티 WEEK 띠: 파스텔 단색, 왼쪽 머리글 → 굵은 이름 → 판매가 + 정가 줄, 오른쪽 사진, 원형 % 배지 하나 — 뒤 큰 영문은 지어 넣는 영문이라 뺌) */
  wbweek: () => [
    "Technique: event week strip banner. One soft pastel background color across the whole banner, plain and flat, no scenery.",
    "Left side (about 55% of the width), left-aligned: the label text small, then the product or service name bold and large, then any short composition line small, then the price large in the accent color with the original price small and struck through beside it (only when both are given).",
    "Right side: a real photograph of the product (or of a person using it, only if the product description is about a person or a treatment) as a clean cut-out on the pastel color, large, reaching the bottom edge.",
    "If one given text holds a percentage, put that text in one small round badge in the top right corner (only once on the whole banner). No large background words or letters.",
    // 2026-12-01 S7: 가게 이름이 이름과 가격 사이에 끼어 순서가 어색함
    "The store name small at the very bottom of the text group or in a top corner, never between the product name and the price.",
    REAL_PRODUCT,
  ],
  /** 배달앱 띠 (레퍼런스 10 배달앱 소재: 진한 단색 + 음식 사진이 아래 가장자리로 잘려 들어옴 + 굵은 제목 한 낱말 형광 상자) */
  wbdeliver: () => [
    "Technique: delivery-app shop banner. One deep, rich solid background color (a deep red, dark green, deep navy or near-black) across the whole banner.",
    "The dish is a real food photograph seen from a 45-degree angle, large and in the lower part of the banner, cropped by the bottom edge so only its upper part shows.",
    "Text above or beside the dish: the label text small, then the headline bold in two or three short lines in white, with exactly one key word of it set inside a solid bright yellow or neon box with dark text, then the other short lines small.",
    "No 3D objects, cartoon characters, mascots or stickers.",
  ],
  /** 문양 바탕 (레퍼런스 12 고추장 · 된장 띠: 아주 연한 톤온톤 문양 + 실물 상품 누끼 뒤 문양 색 판 + 명조 · 붓 제목 + 작은 붉은 낙관) */
  wbmotif: () => [
    "Technique: refined product banner on a patterned paper background.",
    "Background: a very light warm white or ivory with a subtle tone-on-tone traditional Korean or geometric pattern (thin lines, barely visible, like premium wrapping paper) across the whole banner.",
    "One side: the actual products as real photography cut-outs (jars, bottles or packages), grouped with a slight overlap and soft shadows; behind them one small solid color block (a square or rectangle in a muted accent color with a fine wave or line pattern) partly hidden by the products.",
    "Other side: the headline large and dark in an elegant Korean serif (Myeongjo) or brush-calligraphy style, with one small red square seal mark (a plain stamp shape with no letters) touching its top-left corner; the other short lines small in a light gothic below it; generous empty space.",
    REAL_PRODUCT,
  ],
  /** 사진 + 붓글씨 (레퍼런스 12 식품 띠: 화면 가득 분위기 사진 + 흰 붓글씨 큰 제목 + 작은 선 그림) */
  wbphoto: () => [
    "Technique: atmospheric photo banner with brush calligraphy.",
    "The whole banner is one real, atmospheric photograph that suits the product or shop (where it comes from, its ingredients' landscape, the shop's mood, a night sky or a field), full-bleed edge to edge, gently darkened where the text sits.",
    "The headline large in an expressive Korean brush-calligraphy style in white, with strong thick-and-thin strokes and still easy to read; the other short lines small in a clean white gothic under it; at most one small thin white outline sketch related to the product beside the headline.",
    "No product cut-out pasted on top: if the product appears, it is part of the photograph.",
  ],
  /** 원형 사진 (레퍼런스 13 음식 띠: 어두운 질감 바탕 + 색 테두리 원형 사진 두세 장 겹침 + 손글씨 한 낱말 · 굵은 장평 좁은 제목) */
  wbcircle: () => [
    "Technique: dark banner with circular photos.",
    "Background: a dark textured surface (dark slate, charcoal stone or dark wood) across the whole banner.",
    "One side: two or three real photographs of the product (different views or servings of it) cropped into circles of different sizes that overlap each other, each circle with a thick ring in one bright accent color (the same color for every ring).",
    "Other side: the headline in white, mixing one word in an elegant Korean handwritten script with the rest in a bold condensed sans; the other short lines small; the accent color repeats in one small detail.",
    REAL_PRODUCT,
  ],
  /** 빛나는 숫자 (레퍼런스 12 5% OFF 띠: 연한 바탕 + 광택 · 홀로그램 큰 숫자 + 빛 번짐, 오른쪽 작은 글 묶음) */
  wbglow: () => [
    "Technique: luminous number banner.",
    "Background: very light, almost white, with a soft pearl gradient.",
    "The line that holds the percentage or amount: its digits very large with a glossy holographic or metallic gradient fill (soft iridescent mint, silver and pink tones) and one soft lens-flare light at the edge of the number; the rest of that line smaller beside it, keeping every character of the line in its given order. If no given text holds a percentage or an amount, the headline takes this place.",
    "Other side: the remaining short lines small and thin in a muted color, neatly aligned; plenty of empty space. No product, or at most one small product photo.",
    // 2026-12-01 S4: 작은 상품 사진 병에 지어낸 영문 상표가 찍힘 (글자 검사는 영문을 대조하지 않음)
    REAL_PRODUCT,
  ],
  /**
   * 양쪽 글 + 가운데 상품 (P-030 2026-12-01 대표 레퍼런스 "요런 디자인은 못 따라 하나?"): 진한 단색 · 가운데 상품 누끼 15도 기울임 ·
   * 큰 제목을 양쪽 두 열로 쪼개 줄마다 왼쪽 → 오른쪽으로 읽힘(글자 검사가 위에서 아래 줄 순서로 읽으므로 줄 단위 순서) · 두 톤 · 가는 흰 선이 두 열을 이음
   */
  wbbridge: (texts, q) => {
    const b = bridgeRows(texts);
    const rows = b
      ? b.rows.map(([l, r], i) => `row ${i + 1}: left ${q(l)}, right ${q(r)}`).join("; ")
      : "";
    return [
      "Technique: bold split-type banner with the product in the middle.",
      "Background: one deep, rich solid color across the whole banner (such as deep teal, navy, forest green, burgundy or charcoal, chosen to suit the product), with no pattern, scenery or decoration.",
      "Center: one single product as a real photography cut-out, large (about 70% of the banner's height), tilted about 15 degrees, with a soft shadow below it.",
      b
        ? `The headline ${q(b.headline)} is set very large in an extra-bold Korean gothic, split into two columns, one on each side of the product, exactly like this — ${rows} — so that reading each row from left to right, top to bottom, gives the headline in its exact order. Both columns use the same type size and line height, and each row's left and right pieces sit at exactly the same height. These pieces are the only words in the two columns: never put the label, the store name, the product's name or any other word there, and never repeat a piece. Keep a clear gap between each column and the product: the product never covers or touches any letter.`
        : "The headline is set very large in an extra-bold Korean gothic, split into whole-word pieces in two columns, one on each side of the product, row by row, so that reading each row from left to right gives the headline in its exact order; both columns share one line height and their rows line up.",
      "Two tones in the headline: the one or two key words in white, every other headline word in a slightly lighter tint of the background color, so it melts into the background.",
      "Thin white horizontal lines, one per row, run from the end of each left piece across the product (passing behind it) to the start of the right piece, tying the two columns together.",
      "The store name exactly once, small at the top-left. Every other given text (apart from the headline and the store name) small at the bottom center in the tint color, each once.",
      REAL_PRODUCT,
    ];
  },
};

/**
 * 양쪽 글 + 가운데 상품의 두 열 (P-030 시험 B1 2026-12-01: 그림이 직접 쪼개게 두니 머리글을 열에 넣고 남는 칸을 제목 낱말을 되풀이해 채움 → 검사 탈락).
 * 제목 = 낱말이 둘 이상인 가장 긴 글(숫자 없는 것 먼저 — 넣을 글 순서는 머리글이 비면 달라져서 자리로 못 고름).
 * 조각 = 낱말, 한 글자 낱말(한 · 첫 · 갓 · 향)은 이웃과 붙임, 여섯 조각을 넘으면 짧은 이웃끼리 합침. 줄 = 왼쪽 · 오른쪽 차례 (글자 검사가 줄마다 이어 읽음)
 */
export function bridgeRows(
  texts: readonly string[],
): { headline: string; rows: [string, string][] } | undefined {
  const words = (t: string) => t.trim().split(/\s+/).filter(Boolean);
  const multi = texts.filter((t) => words(t).length >= 2);
  const longest = (list: string[]) => [...list].sort((a, b) => b.length - a.length)[0];
  const headline = longest(multi.filter((t) => !/\d/.test(t))) ?? longest(multi);
  if (!headline) return undefined;
  const pieces: string[] = [];
  for (const w of words(headline)) {
    const last = pieces[pieces.length - 1];
    // 앞 조각이 한 글자면 이 낱말을 붙인다 ("한" + "잔의"), 마지막 한 글자 낱말은 앞에 붙인다 ("커피" + "향")
    if (last !== undefined && last.length === 1) pieces[pieces.length - 1] = `${last} ${w}`;
    else pieces.push(w);
  }
  if (pieces.length > 1 && pieces[pieces.length - 1].length === 1)
    pieces.splice(-2, 2, `${pieces[pieces.length - 2]} ${pieces[pieces.length - 1]}`);
  // 여섯 조각을 넘거나 홀수면 짧은 이웃끼리 합친다 — 빈칸이 있으면 그림이 상품 이름을 지어 채움 (P-030 시험 B3: 빈 오른쪽 칸에 "세럼", 글자 검사는 숫자 없는 낱말을 못 잡음)
  while (pieces.length > 6 || (pieces.length > 2 && pieces.length % 2 === 1)) {
    let at = 0;
    for (let i = 1; i < pieces.length - 1; i++)
      if (pieces[i].length + pieces[i + 1].length < pieces[at].length + pieces[at + 1].length)
        at = i;
    pieces.splice(at, 2, `${pieces[at]} ${pieces[at + 1]}`);
  }
  if (pieces.length < 2) return undefined;
  const rows: [string, string][] = [];
  for (let i = 0; i < pieces.length; i += 2) rows.push([pieces[i], pieces[i + 1]]);
  return { headline, rows };
}

/** 사장님 사진에서 상품만 (P-027 시험 2026-12-01: 그라인더 사진 속 손 · 나무 탁자까지 그대로 따라옴) */
export const WEB_PHOTO_ONLY =
  "From the owner's photo use only the product itself: leave out hands, people, tables, boards, plates of other things and anything else around it.";

/**
 * 다 그린 뒤 바탕색으로 늘릴 쪽 (P-027 webPlaces placeRoom, 팀장 결정 1번): 늘릴 자리에 상품이 걸리면 잘린 자리가 늘어나 보여서 가장자리를 비운다.
 * 틀 줄의 "가장자리를 살짝 뚫고 나감"보다 이 줄이 이긴다.
 */
export function roomLine(room: "x" | "y" | null | undefined): string {
  if (room === "x")
    return "This banner will later be extended on the left and right with its own background color, so keep the product and every element fully inside the frame (nothing touching or breaking out of any edge) and keep the left and right 10% of the banner empty: the very same background simply continues to the edge, with no separate band, panel, border, frame or lighter strip there. This overrides any instruction about breaking out of the edges.";
  if (room === "y")
    return "This banner will later be extended at the top and bottom with its own background color, so keep the product and every element away from the top and bottom edges (nothing touching or breaking out of them) and keep the top and bottom 8% empty: the very same background simply continues to the edge, with no separate band, panel, border, frame or lighter strip there. This overrides any instruction about breaking out of the edges.";
  return "";
}

/**
 * 디자인 손맛 (2026-12-01 대표 "웹배너도 초기 포스터처럼 ppt 템플릿처럼 나오고 있거든? 좀 디자인적 요소를 가미할 순 없어?").
 * banner-craft 원칙: 한 장에 기법 2~3개 · 시선은 하나 · 장식은 조연. 틀마다 다른 기법을 써서 넷이 같아 보이지 않게.
 */
const CRAFT: Record<WebLook, string[]> = {
  wbside: [
    "Craft: the hero stands on a simple low podium or round plinth in a tint of the background color and casts a real soft contact shadow; one large diagonal band or soft circle in a lighter tint sits behind the hero and runs partly behind the text group, so the layers overlap.",
  ],
  wbcenter: [
    "Craft: the objects on the two sides sit at different depths (one large and crisp in front, one smaller and slightly soft behind it), as in a real photo; a soft radial light glow sits behind the headline; five to eight small confetti pieces or tiny sparkles in the accent color float in the empty areas, never on letters.",
  ],
  wbsplit: [
    "Craft: the photo side is lit like a real studio shot with a soft shadow; on the text panel one large soft circle in a slightly lighter tint sits behind the text; the accent word of the headline is in a contrasting color with a short thick brush underline.",
  ],
  wbsale: [
    "Craft: the products stand on the color shape and cast real soft shadows on it, grouped with a little overlap like a real product shoot; the big number has depth (a two-tone fill or a thin offset shadow in a darker tint); one short brush stroke or two small sparkle marks near the number.",
  ],
  wbweek: [
    "Craft: one large soft circle in a lighter or deeper tint of the pastel sits behind the photo; the photo has a gentle soft shadow and a soft rim light; a short thin accent line sits between the label and the product name.",
  ],
  wbdeliver: [
    "Craft: a soft spotlight falls on the dish while the background darkens gently toward the corners; the neon keyword box is tilted slightly (about 3 degrees); a fine, subtle print grain over the background.",
  ],
  wbmotif: [
    "Craft: a fine paper texture over the background; the color block slightly offset behind the products; soft natural shadows.",
  ],
  wbphoto: [
    "Craft: cinematic light in the photograph (warm golden or deep night tones) and a gentle gradient for text contrast.",
  ],
  wbcircle: [
    "Craft: the circles cast soft shadows on the textured surface; a short thin accent-color line under the script word.",
  ],
  wbglow: [
    "Craft: a soft glow around the number and one faint diagonal light sweep across the background.",
  ],
  wbbridge: [
    "Craft: soft studio light on the product with one clean highlight; the background very slightly brighter right behind the product. Nothing else decorates the banner.",
  ],
};
const CRAFT_COMMON =
  "This must look like a professional Korean e-commerce banner made in Photoshop by a commerce designer, never a flat presentation slide or a template: real depth (light, shadow, elements overlapping each other in layers), strong size contrast, a lively composition. Use only the craft elements listed above; nothing covers any letter, and decorations never contain letters or numbers.";

const WEB_COMMON =
  "Like a real Korean online shopping mall event banner: bright, clean and bold, few words, two or three colors plus the hero, one kind of decoration at most, the store name small and once. Every given text appears on the banner exactly once — none left out, none written twice (not again in a badge, sticker, pill or on the product). Keep every text well inside the edges. Never break a Korean word across two lines. Every number in these instructions (percentages, sizes) is a measurement for you, never text.";

/**
 * 상품 · 포장에 글자 없음 (P-030 시험 2026-12-01 P30-3: 밀키트 상자 · 봉지에 가게 이름을 세 번 더 찍고 지어낸 영문 "PRIMIUM HEAL KIT" — 글자 검사가 "4번 나옴"으로 떨어뜨림).
 * 실사 줄의 "labels kept blank"만으로는 포장 식품 · 상자에 가게 이름을 상표처럼 찍는다.
 */
const NO_PACK_TEXT =
  "Products, packages, boxes, pouches, bags and labels carry no readable words, letters, numbers, store names or brand names at all (plain or with abstract shapes only): the store name and every other text appear only in the text group, once.";
/** 레퍼런스 세트 "만들지 말 것"(X 24장: 점토 · 광택 3D, 아치 · 유기 곡선 사진 마스크, 자막형 외곽선 글자, 캐릭터, 과밀 정보) */
const WEB_NEVER =
  "Never: clay-like or glossy 3D objects, 3D characters or mascots, arch-shaped or wavy organic photo masks, subtitle-style outlined letters, or crowded information with many small boxes.";

/**
 * 상품 종류마다 (P-030 레퍼런스 세트 웹배너 203장 분포, webGoods.ts):
 * 패션 = 반분할 · 사진 가득 · 모델 착용 · 세리프 작게 · 차분한 색 / 뷰티 = 단색 + 제품 누끼 2~3개 · 원료 소품 · 파스텔 · 굵은 고딕 /
 * 식품 = 실사 정물 · 원재료(포장 식품만) · 따뜻한 색 · 굵은 명조 / 카페 = 음료 · 디저트 나란히 · 원두 · 얼음 · 베이지 · 갈색 · 세리프 /
 * 생활 = 4분의 3 각도 실사 · 쓰는 곳 소품 하나 · 밝고 차분한 색
 */
type GoodsLines = { hero: string; props: string; palette: string; type: string };
const GOODS: Record<WebGoods, GoodsLines> = {
  fashion: {
    hero: "Fashion item: show it worn by one model in a real editorial fashion photograph (natural pose and light; the face may be partly cropped by the frame or turned away), or, for bags, shoes and accessories, as a styled real still-life photograph; true fabric texture, drape and fit.",
    props: "No decorative props: the photograph and the empty space do the work.",
    palette:
      "Colors: muted, refined fashion tones (ivory, beige, sand, warm grey, soft black or one deep seasonal color taken from the clothes); never neon or candy colors.",
    type: "Typeface (this overrides the typeface and any accent-word color, underline or highlight named above): the headline in an elegant Korean serif (Myeongjo) or a refined thin gothic with generous letter spacing, medium size rather than huge, with no colored key word, no underline and no highlight box; a benefit number, if any, may be large in a bold display face; the other lines small and quiet.",
  },
  beauty: {
    hero: "Beauty product: the bottles, tubes or jars as real product photography, a small group of two or three from the same line, slightly overlapping or on a gentle diagonal, with clean glossy highlights on the containers.",
    props:
      "Around the product, one or two real natural props that show what is inside it (a botanical leaf or flower, fresh water drops, a swirl of the cream's texture, a slice of the fruit it contains), photographed in the same light.",
    palette:
      "Colors: one soft pastel family that matches the product (mint, baby pink, sky blue, beige, lilac or pale green), with a slightly deeper tint of it for depth.",
    type: "Typeface (this overrides the typeface named above): the headline in an extra-bold clean Korean gothic in near-black (or white on a deep color), two short lines; at most one key word in one accent color.",
  },
  food: {
    hero: "Food product: real food photography that makes it look delicious, natural light, true colors and textures; a packaged food is shown together with the food itself, opened or served beside the package.",
    props:
      "Only for a packaged food (a jar, bottle, pouch or box): a few of its real raw ingredients may lie naturally on the surface beside it. A cooked dish has nothing around it.",
    palette:
      "Colors: warm and appetizing (deep red, warm beige, fresh green, wood or cream tones).",
    type: "Typeface (this overrides the typeface named above): the headline in a bold Korean Myeongjo (serif) display face or a strong brush-style face, short and confident; the other lines in a clean gothic.",
  },
  cafe: {
    hero: "Cafe menu: the drinks or desserts as real photography, two or three cups or plates in a neat row or a gentle step (or one large), with true details: condensation on cold glasses, crema or latte art, flaky crumbs.",
    props:
      "A few real coffee beans, ice cubes, fruit slices or crumbs that belong to the menu lie around the base; nothing floats in the air.",
    palette:
      "Colors: cafe tones (warm beige, cream, caramel brown, olive green or one soft fruit color from the menu).",
    type: "Typeface (this overrides the typeface named above): the headline in a refined Korean serif or a bold condensed display face with calm spacing.",
  },
  living: {
    hero: "Everyday product: real product photography at a flattering three-quarter angle with crisp edges and true materials (matte, glossy, wood, fabric, metal or glass); one item large, or a neat set of the same line.",
    props:
      "At most one or two simple real objects that show where it is used (a folded linen cloth, a green leaf, a wooden tray, a smooth stone), photographed with it.",
    palette:
      "Colors: clean and calm (white, light grey, sand or sage) with one clear accent color.",
    type: "Typeface (this overrides the typeface named above): the headline in an extra-bold clean Korean gothic, two short lines; at most one key word in the accent color.",
  },
};
/** 틀마다 받는 종류 줄: 바탕 · 글꼴이 틀의 얼굴인 것(문양 · 붓글씨 · 원형 사진 · 배달앱 · 빛나는 숫자)은 주인공 줄만 */
const GOODS_TAKES: Record<WebLook, readonly (keyof GoodsLines)[]> = {
  wbside: ["hero", "props", "palette", "type"],
  wbcenter: ["hero", "props", "palette", "type"],
  wbsplit: ["hero", "props", "palette", "type"],
  wbsale: ["hero", "props"],
  wbweek: ["hero", "props", "type"],
  wbdeliver: [],
  wbmotif: ["hero"],
  wbphoto: ["hero"],
  wbcircle: ["hero"],
  wbglow: [],
  // 한 상품 · 진한 단색 · 장식 없음이 틀의 얼굴 (종류 주인공 줄의 "두세 개 묶음" · 파스텔이 부딪힘)
  wbbridge: [],
};
/** 패션은 모델이 입은 사진 (사장님 사진이 없을 때) — 지시문 끝 "사람 없음" 줄 대신 (fullRender) */
export function webModel(kind: WebGoods | undefined, photo: boolean): boolean {
  return kind === "fashion" && !photo;
}

/**
 * 세로 · 정사각 (레퍼런스 세트: 세로 이벤트 51장 = 위 제목 + 아래 정물(V1) · 사진 가득 + 위 1/3 제목(V2), 정사각 22장 = 왼쪽 위 제목 + 아래 상품).
 * 틀 줄의 왼쪽 · 오른쪽 자리를 바꾼다. 가로(16:9 · 21:9)는 틀 줄 그대로. 손님 올릴 곳에는 아직 세로 · 정사각이 없다 (관리자 시험만)
 */
export function webShapeLines(aspect: string | undefined): string[] {
  if (aspect === "4:5" || aspect === "3:4" || aspect === "9:16")
    return [
      "Vertical format (this overrides the left and right placement above): the text group sits in the upper third, centered or aligned to the top-left; the product stands large in the lower half on the surface or a low podium, its base near the bottom edge; a split becomes a photo on top and the text panel below. The same background, colors and typeface as described above.",
    ];
  if (aspect === "1:1")
    return [
      "Square format (this overrides the left and right placement above): the headline at the top-left in two or three short lines with the other lines under it, and the product large in the lower right half; a split becomes a photo on top and the text panel below.",
    ];
  return [];
}

export function webDesign(
  look: WebLook,
  texts: string[],
  q: Q,
  o: { photo?: boolean; subject?: string; kind?: WebGoods; aspect?: string } = {},
): string[] {
  const design = DESIGNS[look](texts, q);
  const goods = o.kind ? GOODS[o.kind] : undefined;
  // 사장님 사진이면 주인공은 그 사진 (종류의 그리는 법 줄은 빼고 소품 · 색 · 글꼴만)
  const kindLines = goods
    ? GOODS_TAKES[look].filter((k) => !(o.photo && k === "hero")).map((k) => goods[k])
    : [];
  // 배달앱 띠 · 식품은 음식 실사 줄 (업종 규칙을 쓰지 않는 웹배너라 여기서, industryDesign 과 같은 줄)
  const food =
    look === "wbdeliver" || o.kind === "food"
      ? [
          ...foodRealLines(`${o.subject ?? ""} ${texts.join(" ")}`),
          o.photo ? FOOD_PHOTO_ONLY : FOOD_ONLY_ORDERED,
        ]
      : [];
  // 글 + 상품 · 가운데 제목 · 반반은 틀 줄에 실사 줄이 없었다 (예전 3D 혜택 물건 자리). 사진 가득 · 배달앱은 자기 실사 줄
  const real =
    design.includes(REAL_PRODUCT) || look === "wbphoto" || look === "wbdeliver"
      ? []
      : [REAL_PRODUCT];
  return [
    ...design,
    ...real,
    ...kindLines,
    ...CRAFT[look],
    CRAFT_COMMON,
    ...food,
    ...webShapeLines(o.aspect),
    ctaLine(texts, q),
    NO_PACK_TEXT,
    WEB_COMMON,
    WEB_NEVER,
  ];
}
