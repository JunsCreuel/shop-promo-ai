import "server-only";
import { WEB_LOOKS, WEB_REAL_LOOKS } from "@/components/admin/fullDraft";
import type { WebEvent, WebEventId, WebLook } from "@/components/auto-banner/webEvents";
import { FOOD_ONLY_ORDERED, FOOD_PHOTO_ONLY, foodRealLines } from "./industryDesign";

/**
 * 웹배너 그림 지시 (P-027, 2026-12-01 대표 "보통 웹배너라 하면 이벤트, 온라인 사업자, 쇼핑몰 광고").
 * 디자인 틀 셋(16:9 전용) · 이벤트마다 주인공 줄 · 상품 사진이 없을 때 3D 혜택 물건. 업종 규칙은 쓰지 않는다.
 * 짜임 근거 = docs/design/web-banner-refs/README.md (대표 레퍼런스 9장, 문구 · 브랜드 · 숫자는 옮기지 않음), 약속 = docs/agents/round1/P-027-web-banner.md.
 * 서버에만 둔다 (지시문은 손님 화면 코드에 나가지 않음).
 */
type Q = (t: string) => string;

export function isWebLook(look: string | undefined): look is WebLook {
  return ([...WEB_LOOKS, ...WEB_REAL_LOOKS] as readonly string[]).includes(look ?? "");
}

/** 혜택 물건 (상품 사진이 없을 때, 레퍼런스 05 · 08 묶음의 3D 물건) — 글자 · 숫자 없는 물건만 */
const PROPS: Record<WebEventId, string> = {
  "web-sale": "a shopping bag and a blank price tag",
  "web-1plus1": "two identical gift boxes side by side",
  "web-coupon": "one or two coupon tickets (rounded tickets with a small half-circle cutout on both sides)",
  "web-point": "a small stack of gold coins",
  "web-attend": "a desk calendar with one day circled, and a round stamp",
  "web-new": "a gift box with a ribbon",
  "web-brand": "a shopping bag",
  "web-signup": "a gift box and a coupon ticket",
};
/** 넣을 글에 이 혜택이 있어야 혜택 물건을 그린다 (약속 3장 "넣을 글에 그 혜택(쿠폰 · 적립 · %)이 있을 때만") */
const BENEFIT: Record<WebEventId, RegExp> = {
  "web-sale": /\d\s*%|할인|세일|특가|기획전|sale/i,
  "web-1plus1": /\d\s*\+\s*\d/,
  "web-coupon": /쿠폰/,
  "web-point": /적립|포인트|\d\s*P\b/,
  "web-attend": /출석/,
  "web-new": /신상|신제품|입고|출시|new/i,
  "web-brand": /브랜드/,
  "web-signup": /가입/,
};

/**
 * 상품 사진이 없을 때 그릴 혜택 물건 (없으면 ""). 숫자 · 글이 주인공인 이벤트는 사진이 없으면 물건으로,
 * 상품이 주인공인 이벤트(신상품 · 브랜드데이)는 "어떤 상품을 파세요?" 답이 있으면 그 상품을 그린다.
 */
export function webProps(ev: WebEvent | undefined, texts: string[], o: { photo: boolean; subject: string }): string {
  if (!ev || o.photo) return "";
  if (ev.hero === "product" && o.subject.trim()) return "";
  const id = ev.id as WebEventId;
  return BENEFIT[id]?.test(texts.join(" ")) ? PROPS[id] : "";
}
export function webPropsLine(props: string): string {
  return `There is no product photo: instead of a product, show ${props} as clean, glossy 3D objects (a soft studio render with soft shadows) in the banner's colors, placed where the technique puts the product. The objects carry no letters, numbers, percentages or logos.`;
}

/** 혜택 숫자 줄 찾기: %, N+N, 쿠폰 · 적립 금액 (판매가 · 정가 줄은 빼고) */
const NUM = /\d\s*%|\d\s*\+\s*\d|\d[\d,]*\s*(?:원|P\b|포인트)/;
export function benefitText(texts: string[], price = "", was = ""): string {
  return texts.find((t) => NUM.test(t) && t !== price.trim() && t !== was.trim()) ?? "";
}

/** 이벤트 주인공 줄 (가게 상황의 situationLines 대신) */
export function webEventLines(ev: WebEvent, texts: string[], q: Q, price = "", was = ""): string[] {
  if (ev.hero === "product") return ["The product is the hero of this banner: large, crisp and true to life, the first thing the eye lands on."];
  if (ev.hero === "info")
    return ["The event information is the hero: the headline large, then the period and what the customer receives as short, clear lines that read at a glance."];
  const num = benefitText(texts, price, was);
  return num
    ? [`The event benefit ${q(num)} is the hero: the largest, boldest element after the headline (if the headline is that text, the headline is the hero), in the accent color. Show it once; never add another number, percentage or amount.`]
    : ["There is no benefit number among the texts: do not draw any percentage, amount or 1+1 of your own."];
}

/** 단추 말 (사장님이 적었을 때만 단추 모양, 약속 4장) */
const CTA = /(?:보러\s*가기|바로\s*가기|구매하기|구경하기|받으러\s*가기|참여하기|신청하기|더\s*보기|확인하기|지금\s*받기|쿠폰\s*받기|다운로드)$/;
function ctaLine(texts: string[], q: Q): string {
  const cta = texts.find((t) => CTA.test(t.trim()));
  return cta
    ? `Draw ${q(cta)} as one small rounded button under the text group; it is the only button.`
    : "No buttons, arrows or button-like shapes: there is no call-to-action text.";
}

const BG = "One solid background color, or a soft gradient of that same color, across the whole banner; no scenery, room, table or floor.";
const BADGE = "If one given info line holds the benefit number, it may sit inside one round badge instead of in the list (still only once on the whole banner).";

/**
 * 실물 사진 틀 (2026-12-01 대표 레퍼런스 10 · 11 "이런 게 웹배너 광고야" — 3D 소품 없이 실물 사진 누끼가 품질 기준):
 * 혜택 물건(3D 쇼핑백 · 쿠폰 등)을 그리지 않고 상품 · 음식을 실제 사진처럼.
 */
export const REAL_PHOTO_LOOKS: ReadonlySet<string> = new Set<WebLook>(["wbsale", "wbweek", "wbdeliver"]);
const REAL_PRODUCT = "The product is real product photography (true-to-life materials, labels kept blank or abstract, soft studio light), never a 3D render, a toy-like model or an illustration.";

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
    "Middle (about the central 50% of the width): the text group centered — the label text in a small rounded pill, then the headline huge in an extra-bold Korean gothic in two short stacked lines with one key word in the accent color, then one or two short info lines small below.",
    "Left and right of the text group sit the visuals: the hero on one side (or split across both sides when it is a set of objects), and one or two simple glossy 3D shapes in the accent color (a tied bow, a sphere, a gift box) on the other side if it is empty. Never a second, different product.",
    `${BADGE} The period (dates) may sit inside one star-shaped sticker.`,
  ],
  /** 반반 (레퍼런스 06-3 · 06-4 · 09-2) */
  wbsplit: (texts, q) => {
    const coupons = texts.filter((t) => /쿠폰/.test(t));
    return [
      "Technique: split web banner. The banner is divided into two parts side by side: one part (about 45-50% of the width) is a photograph of the hero filling its part edge to edge in soft, bright studio light; the other part is one solid color panel holding the text group, centered.",
      "Where the two parts meet, the color panel cuts into the photo with one small triangular notch at mid-height.",
      "Text panel: the label text in a small rounded pill, then the headline large in an extra-bold Korean gothic (at most two short lines), then the other info lines small below.",
      coupons.length >= 2 ? `Show ${coupons.map(q).join(" and ")} each on its own coupon card (a rounded ticket with a small half-circle cutout on both sides), side by side in the text panel.` : "",
    ].filter(Boolean);
  },
  /** 할인 크게 (레퍼런스 10 쇼핑몰 소재: "~15%" · "UP TO 44% OFF" — 숫자만 아주 크게, 실물 상품 누끼 묶음, 흰 바탕 + 사선 색면 하나) */
  wbsale: () => [
    "Technique: web sale banner with a huge discount number.",
    "Background: white or a very light neutral, with one bold color shape cutting in from one side: a diagonal color plane, a large half circle or one arch (only one shape).",
    "One side (about 45% of the width): the text group, left-aligned — the label text small on top like an event name, then the line that holds the percentage or amount with only the digits extremely large in an extra-bold sans (a leading ~ and the % sign much smaller, right beside the digits; the words of that line small next to or above the number), then the other short lines small. The store name small in a top corner.",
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
    REAL_PRODUCT,
  ],
  /** 배달앱 띠 (레퍼런스 10 배달앱 소재: 진한 단색 + 음식 사진이 아래 가장자리로 잘려 들어옴 + 굵은 제목 한 낱말 형광 상자) */
  wbdeliver: () => [
    "Technique: delivery-app shop banner. One deep, rich solid background color (a deep red, dark green, deep navy or near-black) across the whole banner.",
    "The dish is a real food photograph seen from a 45-degree angle, large and in the lower part of the banner, cropped by the bottom edge so only its upper part shows.",
    "Text above or beside the dish: the label text small, then the headline bold in two or three short lines in white, with exactly one key word of it set inside a solid bright yellow or neon box with dark text, then the other short lines small.",
    "No 3D objects, cartoon characters, mascots or stickers.",
  ],
};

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

const WEB_COMMON =
  "Like a real Korean online shopping mall event banner: bright, clean and bold, few words, two or three colors plus the hero, one kind of decoration at most, the store name small and once. Keep every text well inside the edges. Never break a Korean word across two lines. Every number in these instructions (percentages, sizes) is a measurement for you, never text.";

export function webDesign(look: WebLook, texts: string[], q: Q, o: { photo?: boolean; subject?: string } = {}): string[] {
  // 배달앱 띠는 음식 실사 줄 (업종 규칙을 쓰지 않는 웹배너라 여기서, industryDesign 과 같은 줄)
  const food = look === "wbdeliver" ? [...foodRealLines(`${o.subject ?? ""} ${texts.join(" ")}`), o.photo ? FOOD_PHOTO_ONLY : FOOD_ONLY_ORDERED] : [];
  return [...DESIGNS[look](texts, q), ...food, ctaLine(texts, q), WEB_COMMON];
}
