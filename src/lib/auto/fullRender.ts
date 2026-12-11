import "server-only";
import { logoBandLine } from "./logoStrip";
import sharp from "sharp";
import { falClient, removeBackground } from "./imageGen";
import { AUTO_MODEL, getClient, isAiConfigured } from "./analyze";
import { meterClaude, meterFal } from "./costMeter";
import { feedTextsMatch } from "@/lib/auto/textsMatch";
import { fitDesign } from "./industryFit";
import { menuProblems, menuPrompt, type MenuBoardInput } from "./menuBoard";
import { strayLines, strayProblems } from "./strayLines";
import { TELL_ASK, TELL_IDS, tellsOf, type Tell } from "./tells";
import { isSentence } from "@/components/auto-banner/posterLine";
import {
  CARD_LOOKS,
  FULL_LOOKS,
  PHOTO_LOOKS,
  TECH_LOOKS,
  type DraftLayout,
  type FullLook,
  MED_LOOKS,
  RESEARCH_LOOKS,
  WEB_LOOKS,
  WEB_REAL_LOOKS,
} from "@/components/admin/fullDraft";
import { webEventById } from "@/components/auto-banner/webEvents";
import {
  WEB_PHOTO_ONLY,
  isWebLook,
  roomLine,
  webDesign,
  webEventLines,
  webModel,
} from "./webBanner";
import { webGoodsKind } from "@/components/auto-banner/webGoods";
import { cardDesign, cardOpening, isCardLook } from "./cardLooks";
import { bumpGenerated } from "@/lib/stats/generated";
import { wishLine } from "./wishDraw";
import {
  FOOD_ONLY_ORDERED,
  FOOD_PHOTO_ONLY,
  fitnessKind,
  foodRealLines,
  industryLines,
  industryHasPerson,
  plainFoodSubject,
} from "./industryDesign";
import {
  EST_LOOKS,
  EST_PEOPLE,
  EST_WORD_LOOKS,
  OWN_FRAMING,
  PROMO_LOOKS,
  WORD_LOOKS,
  estWords,
  isReferenceLook,
  referenceDesign,
  referenceGrain,
  type GridItem,
} from "./referenceLooks";
import { MED_MODEL_RULE, MED_NO_PEOPLE, MED_PEOPLE, medDesign } from "./medicalDesign";
import { VIRTUAL_PERSON, type PersonBox } from "./virtualPerson";
import { splitDetail } from "@/components/auto-banner/medicalAd";
import type { IndustryId } from "@/components/auto-banner/brief";

/**
 * 전체 렌더 시험 (2026-11-17 사용자 지시 "코드 배치 말고 우리도 렌더 형식으로 한번 가 보자", 관리자 /admin/lab 에서만).
 * 지금 만들기 흐름은 코드가 글자·상자를 배치하고 위쪽 3D 장면만 이미지 AI 가 다시 그린다 → 정보 영역이 평평해 "PPT 같다".
 * 여기서는 코드가 그린 평평한 밑그림(글자 내용·자리만 잡음) 한 장 전체를 이미지 AI 가 광고 이미지로 다시 그린다.
 * 글자 지키기는 행사 세트 피드 이미지와 같은 방식: 받은 그림의 글자를 Claude 가 읽어(넣은 글은 알려 주지 않음) 대조 —
 * 넣은 글이 모두 있고 넣지 않은 숫자가 새로 생기지 않아야 통과. 틀리면 한 번 더 그린다.
 * 시험 화면이라 두 번 다 틀려도 마지막 그림과 무엇이 틀렸는지를 돌려준다 (실제 흐름에 넣을 때는 실패로 막아야 함).
 * 모델: 아래 IMAGE_ENGINE (GPT Image 2.5 Flare, 장당 약 $0.064 ≈ 93원) + 글자 읽기 약 10원.
 */

/**
 * 그림 엔진 스위치. "gpt25" = GPT Image 2.5 Flare, "nanoPro" = Nano Banana Pro (예전, 장당 $0.15).
 * 되돌리려면 이 값만 "nanoPro" 로 바꾼다. 피드 · 나누기 · 사진 다듬기는 따로 Nano Banana Pro 그대로.
 */
export const IMAGE_ENGINE = "gpt25" as "gpt25" | "nanoPro";
const ENGINES = {
  gpt25: {
    edit: "openai/gpt-image-2.5/flare/edit",
    text: "openai/gpt-image-2.5/flare/text-to-image",
    label: "GPT Image 2.5 Flare",
    usd: 0.064,
  },
  nanoPro: {
    edit: "fal-ai/nano-banana-pro/edit",
    text: "fal-ai/nano-banana-pro",
    label: "Nano Banana Pro",
    usd: 0.15,
  },
} as const;
export const FULL_MODEL: string = ENGINES[IMAGE_ENGINE].edit;
/** 밑그림 없이 통째로 그릴 때(F · 사진 먼저 사진 · 메뉴판)의 모델 */
export const FULL_TEXT_MODEL: string = ENGINES[IMAGE_ENGINE].text;

/** GPT Image 는 비율 대신 픽셀 크기 (16 의 배수, 가로세로 3:1 안, 긴 변 2K 안팎) */
const GPT_SIZE: Readonly<Record<string, { width: number; height: number }>> = {
  "1:1": { width: 2048, height: 2048 },
  "4:5": { width: 1632, height: 2048 },
  "3:4": { width: 1536, height: 2048 },
  "4:3": { width: 2048, height: 1536 },
  "2:3": { width: 1360, height: 2048 },
  "3:2": { width: 2048, height: 1360 },
  "16:9": { width: 2560, height: 1440 },
  "9:16": { width: 1440, height: 2560 },
  "21:9": { width: 2688, height: 1152 },
};

/** 비율이 정해지지 않은 사진(사진 다듬기)을 GPT Image 크기로: 원래 비율 그대로(3:1 안), 긴 변 2048, 16 의 배수 */
function fitSize(width: number, height: number): { width: number; height: number } {
  const ratio = Math.min(3, Math.max(1 / 3, width / Math.max(1, height)));
  const w = ratio >= 1 ? 2048 : 2048 * ratio;
  const h = ratio >= 1 ? 2048 / ratio : 2048;
  const r16 = (n: number) => Math.max(16, Math.round(n / 16) * 16);
  return { width: r16(w), height: r16(h) };
}

/** 사진 한 장을 고쳐 그릴 때의 입력 (비율은 원래 사진을 따름) */
export function enginePhotoInput(
  prompt: string,
  src: string,
  width: number,
  height: number,
): Record<string, unknown> {
  const base = { prompt, image_urls: [src], num_images: 1, output_format: "jpeg" };
  if (IMAGE_ENGINE === "nanoPro") return { ...base, resolution: "2K" };
  return { ...base, image_size: fitSize(width, height), quality: "high" };
}

/** 그림 엔진에 넘길 입력 (srcs 가 있으면 그림 고치기, 없으면 글→그림) */
export function engineInput(
  prompt: string,
  aspect: string,
  srcs: string[],
): Record<string, unknown> {
  const base = {
    prompt,
    num_images: 1,
    output_format: "jpeg",
    ...(srcs.length ? { image_urls: srcs } : {}),
  };
  if (IMAGE_ENGINE === "nanoPro") return { ...base, aspect_ratio: aspect, resolution: "2K" };
  return { ...base, image_size: GPT_SIZE[aspect] ?? GPT_SIZE["1:1"], quality: "high" };
}
/**
 * 16:9 = 블로그·웹 배너(가로) · 9:16 = 스토리·세로 배너 (2026-11-20 P-031 온라인 크기)
 * 21:9 = 웹배너 가로 띠 (P-027, 2026-12-01 대표 "추천대로" — 올릴 곳 크기: 배달앱 가게 배너 1280×560 · 카카오 · 쇼핑몰 PC 메인은 21:9 를 그려 늘림, webPlaces.ts)
 */
export const FULL_ASPECTS = ["1:1", "4:5", "3:4", "16:9", "9:16", "21:9"] as const;
export type FullAspect = (typeof FULL_ASPECTS)[number];

/**
 * 그림 방향. 2026-11-17 실제 사이트 시험(사진 광고·콜라주·3D 렌더 5장)에서 사용자가 "콜라주가 제일 퀄리티가 좋다" →
 * 콜라주만 남기고 사진 광고·3D 렌더는 뺐다 (뺀 지시문은 git 기록에 있음). 다른 서비스의 그림·문구를 따라 그리지 않는다.
 */
export const FULL_ARTS = {
  collage:
    "Art direction: a lively editorial collage. A photographic or painterly scenic background that suits the subject, the hero as a large cut-out with a clean white sticker outline overlapping the layout, soft paper-cut shapes in the palette color, and a few small hand-drawn doodle accents (sparkles, short strokes, one curved arrow). The headline letters may carry a subtle texture taken from the scene.",
} as const;
export type FullArt = keyof typeof FULL_ARTS;

/**
 * 사진 조건 (2026-11-18 사용자 지적 "생성해 주는 사진 자체가 너무 AI 스럽다, 배경에 AI 로 만든 듯한 사진이 들어가 퀄이 낮다" →
 * "업종 하나로 네 가지 조건 비교", AGENT_SYNC P-023 ⑤). 지금 콜라주는 배경에 뿌연 풍경(금빛 안개·흐림)을 깔아 AI 티가 가장 크게 난다.
 *   now   지금 그대로 (비교용)
 *   plain A 배경에서 장면을 뺀다: 단색·종이 질감·오린 도형만, 사진은 주인공 하나 (주인공은 AI 가 그림)
 *   owner B A 배경 + 사장님이 올린 진짜 사진이 주인공 (서버가 누끼를 따서 둘째 그림으로 넘김)
 *   (C 스톡 사진(Pexels)은 사용자 "Pexels API 는 필요 없겠다"로 뺌, 커밋 46e112c 에 있음)
 *   real  D 장면 배경은 두되 진짜 사진처럼 (자연광·실제 색·필름 입자, 안개·빛 번짐 금지) + 코드가 필름 입자를 살짝 얹음
 * 2026-11-19 사용자 비교 "GPT 에 같은 조건을 줬더니 GPT 쪽 반응이 좋았다" (GPT = 손글씨 제목·가운데 큰 상품 사진·주제 장식·감성 문구,
 * 대신 "한정판때" 오타와 지어낸 문구) → 사용자 "감성 문구 허용하고 세 가지 시험":
 *   free    E 밑그림은 글 내용만 쓰고 배치·글씨체를 AI 가 새로 디자인 (손글씨 제목 허용, 상품은 스티커 말고 장면 안에)
 *   nodraft F 밑그림 없이 글 목록만 주고 통째로 그림 (text-to-image)
 *   둘 다 짧은 감성 문구 두 개까지 허용했다가 2026-11-28 P-017 기준집으로 뺌 (NO_OWN_COPY). 글자 검사는 그대로: 넣은 글이 다 있고 새 숫자가 없어야 통과 */
export { FULL_LOOKS, PHOTO_LOOKS, type FullLook };

const PLAIN_ART =
  "Art direction: a clean editorial cut-paper collage on a flat background. The background is the draft's flat color with a subtle paper texture and a few large, simple cut-paper shapes in the palette colors. There is NO scenic background: no room, interior, street, landscape, window, sky or any photographed or painted place behind the layout, and no bokeh, haze, glow, sparkle light or light rays. The only photographic element is the hero, cut out with a clean white sticker outline and a soft drop shadow, as if printed and pasted onto the paper. At most two small hand-drawn accents. Even, neutral light and true-to-life colors.";
const REAL_ART =
  "Art direction: a lively editorial collage built on a real photograph. The background is a genuine, unretouched photograph of a real place that suits the subject, as if shot on a phone or a 35mm camera in natural daylight: true-to-life colors, natural shadows, everyday imperfections and a little film grain. The hero is a real photograph too, cut out with a clean white sticker outline. Not painted, not illustrated, not CGI. No fantasy glow, golden haze, sun rays, heavy bokeh, HDR look, over-saturated colors, plastic or waxy surfaces, or perfectly symmetrical styling. A few small hand-drawn doodle accents are fine.";
const PHOTO_HERO =
  "The hero is the object in the second image: a real photograph, already cut out. Place it large in the open area of the layout as a cut-out with a clean white sticker outline and a soft shadow. It must stay that real photograph: keep its exact shape, colors, textures and details; do not redraw, re-imagine, beautify, relight or add anything to it. It must not cover any text. Do not add any other hero object.";

/** 밑그림에 묶이지 않고 새로 디자인하는 조건 (E·F·G) */
export const FREE_LOOKS: readonly FullLook[] = [
  "free",
  "nodraft",
  "studio",
  "bleed",
  "block",
  "minimal",
  ...TECH_LOOKS,
  "retro",
  ...MED_LOOKS,
  ...RESEARCH_LOOKS,
  ...WEB_LOOKS,
  ...WEB_REAL_LOOKS,
  ...CARD_LOOKS,
  "fit",
];

/**
 * G 스튜디오 톤온톤 (2026-11-19 사용자가 큰 카페 브랜드의 딸기 라떼 인스타 포스터를 보여 주며 "약간 저런 느낌을 원한다").
 * 레퍼런스의 문구·배치는 옮기지 않고 기법만: 상품 색 한 가지 계열 · 장소 없는 스튜디오 바탕 · 화면보다 큰 배경 글자(잘림) ·
 * 깔끔한 고딕 제목 · 글은 한 덩어리 · 핵심 낱말만 색 · 넓은 여백 · 재료 몇 개만. 동그란 배지는 금지 (2026-11-12 사용자 지시).
 */
function studioDesign(bigWord: string, q: (t: string) => string): string[] {
  return [
    "Style: a clean, modern brand social-media poster of a top Korean cafe franchise, shot in a photo studio, tone-on-tone.",
    "Color: build the whole poster from ONE color family taken from the product itself (for a strawberry drink: soft strawberry pinks and a deep berry red), plus white. The background is a seamless studio backdrop in a light tint of that color (a slightly deeper wall and a lighter floor are fine). No room, cafe interior, window, wooden table, plants or any place behind the product.",
    // 2026-11-19 사용자가 전달한 기법 설명: 텍스트 비하인드 서브젝트(매거진 커버) = 슈퍼그래픽 타이포 + 상품이 글자 일부를 가리는 겹침 + 톤온톤 → 1·2 반영 (기법 이름 · 좁은 장평 · 같은 계열의 진한 톤)
    bigWord
      ? `Technique: "text behind subject" (magazine-cover layering). Background typography: the English word ${q(bigWord)} as a super-graphic in enormous, heavy, condensed (narrow-width) uppercase sans-serif letters that fill the whole width of the poster and run off its edges, cropped by the frame. Print it in a deeper tone of the same color family (for a pink backdrop, a deep raspberry pink), so the backdrop, the word and the product read as one tone-on-tone palette; it works as a background graphic, not as a message to read. The product stands in front of the word and hides part of some letters, like a model's head overlapping a magazine masthead, which creates depth and draws the eye to the product. Spell it exactly ${q(bigWord)}.`
      : "",
    // 2026-11-20 테스터 의견 "1번은 사진을 딴(누끼) 버전, 2번은 사진이 배경으로 덮인 버전처럼 다양했으면" → 매거진 커버 = 누끼
    "Make the product the hero as a clean cut-out (like a professionally masked product photo): crisp, precise edges, isolated on the seamless backdrop with only a soft contact shadow under it. No table, counter, tray, cloth, board or any surface or scenery under or behind it; keep only its own cup, plate or container if it has one. Very large: about 60-70% of the poster's height, standing in the lower part, lit with soft studio light. Around its base at most a few fresh ingredients that are really in it (for example whole and halved strawberries, a mint leaf), also cleanly isolated. No other props.",
    "Typography: the headline in a clean, bold, modern Korean sans-serif (not brush, calligraphy or hand-lettering); the other texts in the same family, smaller. Put the label, headline and short line together as one block in the calm empty area (usually the top-left): a small rounded pill label on top, then the headline, then one short line in which one or two key words are in the accent color. The price is large and clean, close to the text block or the product. The other info lines (menu names with prices, dates, conditions) are plain short text lines in the text block, one per line, never inside pills, circles or boxes. No round badges, stamps or seals.",
    "Generous calm empty space. At most two small decorations, or none. The shop name small, once.",
  ].filter(Boolean);
}

/**
 * 새 손님 디자인 세 가지 (2026-11-20 사용자 "텍스트 비하인드 매거진 디자인 빼고 나머지 3개는 별로" + 테스터 "1번은 사진을 딴 버전, 2번은 사진이 배경으로 덮인 버전처럼 다양하게"):
 * 매거진 커버(G)처럼 기법이 분명한 디자인으로 바꾼다 — 짜임이 서로 확실히 다르게: 누끼+큰 배경 글자 / 사진 가득 / 컬러 블록 / 여백.
 * 붓글씨·낙서·스티커처럼 "AI 가 꾸민 티"가 나는 장식은 쓰지 않는다.
 */
/** H 풀 사진: 사진 한 장이 포스터 전체를 덮고 글은 사진 위에 */
const BLEED_DESIGN = [
  "Style: a premium lifestyle advertising photograph used as a poster. ONE full-bleed photograph covers the entire poster from edge to edge: no color panels, frames, borders, bands or plain empty areas.",
  "Scene: the product in a real, inviting setting that suits the shop (a cafe table by a window, a restaurant table, a salon station, a flower shop counter…), natural light, shallow depth of field, a calm background and rich, true-to-life colors. The product is the hero: very large and close, about 60-70% of the poster's height, part of the photograph (not a cut-out sticker).",
  "Typography: a clean, bold, modern Korean sans-serif (not brush, calligraphy or hand-lettering). The headline group sits directly on the photograph in its calmest area (usually the top third): a small rounded pill label, then the large headline, then one short line. Keep them readable with a soft natural shade or light gradient in the photo behind them, never with solid boxes or panels. The price is not in that group: it appears only once, large and clean near the product. The other info lines (menu names with prices, dates, conditions) are plain short text lines in the text block, one per line, never inside pills, circles or boxes. The shop name small, once.",
  "No stickers, doodles, sparkles, badges, stamps or cut-paper shapes. At most one subtle decoration, or none.",
];
/** I 컬러 블록: 진한 단색 바탕 + 큰 도형 + 도형 밖으로 튀어나온 누끼 상품 */
const BLOCK_DESIGN = [
  "Style: a bold, modern graphic poster like a top Korean food and lifestyle brand's Instagram post: flat, confident and high-contrast.",
  "Color: the whole background is ONE strong, saturated solid color taken from the product (for example a deep berry red for strawberry, a warm amber for fried chicken, a calm sage green for skincare), with one large simple geometric shape behind the product, a big circle or an arch, in a lighter tint of the same color. No photographed scenery, room, table or surface.",
  "Make the product the hero as a clean cut-out photograph standing in front of that shape and breaking out of it: part of the product extends beyond the shape's edge (frame-breaking), with a soft shadow. Very large: about 60-70% of the poster's height. Nothing else around it: no separate ingredients, toppings or props beside it or floating in the air.",
  "Typography: a huge, heavy, modern Korean sans-serif headline in two stacked lines at the top-left, in white or a very dark tone of the same color for strong contrast; a small rounded pill label above it and one short line below it. The price in a bold rounded pill in a contrasting color near the product. The other info lines (menu names with prices, dates, conditions) are plain short text lines in the text block, one per line, never inside pills, circles or boxes. The shop name small, once, at the bottom.",
  "A flat graphic finish: no gradients or glow, no doodles, no stickers other than the product, no round badges or stamps. At most two small simple shapes (dots or a short line) as accents.",
];
/** J 미니멀: 넓은 여백 · 상품 하나 · 단정한 글자 */
const MINIMAL_DESIGN = [
  "Style: a calm, premium minimalist print ad, like a high-end brand poster in a gallery: lots of empty space, restraint and elegance.",
  // 2026-11-20 업종별 예시: "paper tone" 을 종이 한 장으로 읽어 회색 바닥 위 종이 목업으로 그림 → 색만 말하고 화면 끝까지
  "Background: ONE flat warm off-white or very light neutral color (a light tint of the product's color is fine) that fills the entire canvas to every edge. It is a color field, not an object: no sheet of paper, card, frame, border, margin or shadowed edge, and no second background color around it. No scenery, room, table or props.",
  "The product appears once as a refined studio photograph, either as a clean cut-out with a soft shadow (no white sticker outline) or inside a single neat rectangular photo frame, in the upper or middle part, about 45-55% of the poster's height (still the clear hero, never a small object lost in the space). Nothing else around it.",
  "Typography: small, refined and well spaced. The headline in an elegant modern Korean typeface (a refined serif or a light sans-serif), not heavy and not brush, with generous letter spacing. All texts centered or aligned on one clean axis below the product, with one thin hairline rule between the headline and the details. The price clear but understated. The shop name small at the bottom. At most two text colors (a dark ink and one muted accent).",
  "No pills, badges, stickers, doodles, sparkles or any other decoration.",
  // 2026-11-20 카페 시험: 머리글·감성 문구·가게 이름을 상품 위아래에 두 번씩 씀
  "Every text appears only once: never repeat the label, a phrase or the shop name above and below the product.",
];
const isMed = (look: FullLook): look is (typeof MED_LOOKS)[number] =>
  (MED_LOOKS as readonly string[]).includes(look);
/**
 * 정가 줄 (2026-11-22 한식 예시 그림: 왕갈비탕 정가가 "~~13,000원~~" 처럼 물결표 글자로 그려짐 — 글자 검사는 줄을 "~" 로 읽어서 못 잡음).
 * 줄은 숫자 위에 실제로 그은 선, 물결표·기호는 쓰지 않는다.
 */
export const STRIKE_RULE =
  "Draw the strike-through as a real thin line across the number itself; never write tilde (~) characters, dashes or any other symbols around a price.";
/** 의료 업종 (분석이 정한 영어 업종 이름) */
export const MEDICAL_INDUSTRY =
  /clinic|hospital|dental|dentist|medical|medicine|pharmacy|doctor|physician|한의원|병원|치과|약국|의원/i;
/** 피부관리실·네일 같은 뷰티 가게가 "skin care clinic" 처럼 불려도 의료로 보지 않는다 */
export function isMedicalIndustry(industry: string): boolean {
  return (
    MEDICAL_INDUSTRY.test(industry) &&
    !/spa|esthetic|aesthetic|beauty|salon|skin ?care|nail|lash|wax|에스테틱|피부관리/i.test(
      industry,
    )
  );
}
const LOOK_DESIGNS: Partial<Record<FullLook, string[]>> = {
  bleed: BLEED_DESIGN,
  block: BLOCK_DESIGN,
  minimal: MINIMAL_DESIGN,
};

/**
 * 디자인 기법 8가지 (2026-11-20 사용자 "기법을 내가 설명해 주면 그 기법을 준수해서 생성형 AI 의 디자인과 문구가 들어가야 해", 선택 A).
 * 사용자가 준 기법 설명(docs/design/techniques/)의 짜임 규칙(비율·개수·각도·순서·하지 말 것)을 그대로 옮긴다.
 * 설명 묶음의 예시 그림(딸기 라떼·도넛, 그 색과 배치, 문구)은 옮기지 않는다 — 사용자 지시 "절대 따라가지 마".
 */
const TECH_COMMON = [
  "Finish: a very subtle paper-like grain over the whole poster and a soft contact shadow under every cut-out product, so it feels printed and real, not digitally smooth.",
  "Typefaces: at most two in the whole poster: a clean modern Korean gothic for the information, plus at most one characterful face that suits the technique (a heavy display gothic, an elegant Korean serif, or a handwritten pen script). Never break a Korean word across two lines.",
  "Colors come from the product itself: the background, accent and text colors are tints and shades of the product's main colors, so the photo and the design belong together.",
  // 2026-11-20 카페 시험: 손글씨 메모가 지시문의 기울기 "(-5°)" 를 글로 써서 검사에 걸림
  "Every number in these instructions (percentages, degrees, sizes, color codes) is a measurement for you, never text: do not print any of them on the poster.",
  // 2026-11-20 카페 12장을 본 사용자·테스터 의견 "메인 오브젝트(유자 에이드)가 작다"
  "The product is the hero: make it big, close and detailed, as large as the layout allows without covering any text. A small product lost in empty space is the most common mistake.",
];
const vertical = (a: FullAspect) => a === "4:5" || a === "3:4" || a === "9:16";
/** K 아치·도형 마스크 */
const ARCH_DESIGN = () => [
  "Technique: arch frame mask. Background: one flat, calm solid color, a light tint of the product's main color. No room, scenery or table outside the frame.",
  "In the middle-to-lower part, centered, one tall arch-shaped frame: straight sides and a perfect semicircular top (the top radius is exactly half of the arch's width). The arch is 55-65% of the poster's width and 1.2-1.35 times as tall as it is wide. Fill it with a slightly deeper tint of the background, at least 15% different in lightness so the frame clearly reads. About 2% of the poster's width outside it, one thin hairline outline arch with exactly the same center, at 30-40% opacity, like a picture frame.",
  "Inside the arch, its lower 25-35% is a one-tone-deeper flat surface like a table top. The product stands on that surface as a clean cut-out photograph with a soft contact shadow, big inside the frame: about 65-70% of the arch's height and most of its width. Keep only the top quarter of the arch empty above the product so the frame still reads; never let the product touch the arch's top.",
  "Typography: the headline centered at the top, above the arch, in ONE characterful face (an elegant Korean serif or a bold gothic). A small letter-spaced label above it and one short line below it, smaller. The price sits in a small solid accent-colored circle or pill that overlaps the arch's edge, half inside and half outside, tying the frame to the page. Short info lines as one small line under the arch. The shop name small, centered at the bottom.",
  "No stickers, doodles, sparkles or other shapes.",
];
/** L 스플릿 분할: 세로형이면 위아래 (사진 60 / 글 40), 정사각이면 좌우 */
const HALVES_DESIGN = (a: FullAspect) => [
  vertical(a)
    ? "Technique: split layout. Divide the poster into two clean areas with a straight horizontal seam: the top 60% is a photograph of the product, the bottom 40% is one flat solid color panel that holds all the texts."
    : "Technique: split layout. Divide the poster into two clean areas with a straight vertical seam: the left 52-55% is a photograph of the product, the right 45-48% is one flat solid color panel that holds all the texts.",
  "The photo area: the product large in a simple, real setting with natural light. No text on the photo area.",
  "The panel's color is taken from the darkest color in the photo (a deep shade of the product's color family), calm and not saturated, so the two areas read as one piece. Never lay the photo semi-transparently behind the texts.",
  "One element bridges the two areas: the product slightly crosses the seam, or one small circle sits right on the seam line.",
  "Text panel: a generous inner margin (at least 10% of the poster's short side), everything left-aligned in a clear hierarchy: a small label, then the large headline in a bold modern Korean gothic in a light color, then one short line, then the price large, then the short info lines as small pills. The shop name small at the panel's bottom.",
  "Only one of the two areas may be vivid; keep the other calm. No stickers or doodles.",
];
/** M 벤토 그리드 */
const BENTO_DESIGN = () => [
  "Technique: bento grid. The poster is a tidy grid of rounded rectangular cells like a bento box, on a light background; a short title row above the grid is fine.",
  "Grid: 4 columns. Every gap between cells is the same (about 1.5-2% of the poster's width) and every cell has the same corner radius. 5 to 7 cells in total, fitted together with no empty holes and no overlaps.",
  "One big hero cell takes 25-35% of the whole area and holds the product as a large cut-out photo with a soft contact shadow. At most one more cell holds a photo (a close-up detail of the same product); all other cells are text cells with breathing room.",
  "Each text cell holds exactly one piece of information: a headline cell, a price cell, one cell per info line, a shop name cell; the label is a small tag in the hero cell or above the grid. Generous padding inside every cell; text never touches the rounded corners.",
  "Cell colors: at most four in total: two or three soft pastels from the product's color family plus ONE dark accent cell, used for the price. Clean modern Korean gothic; the headline is the largest text.",
  "No stickers, doodles or decorations outside the cells.",
];
/** N 스티커 배지 (최대 3개, -15~+15도, 흰 테두리 + 그림자, 정보가 있는 것만) */
const STICKER_DESIGN = () => [
  "Technique: sticker badges on a clean poster. Base: a flat two-tone background from the product's color family (a slightly deeper upper wall and a lighter lower floor), the product very large as a clean cut-out photograph with a soft contact shadow (about 60-70% of the poster's height), and the headline huge in a heavy modern Korean display gothic, stacked in two lines at the top-left; the other texts in a clean gothic.",
  "Then stick on two or three die-cut stickers, never more: (1) a spiky starburst badge holding the price; (2) a round badge with the label text running once along the TOP half of its rim, upright and readable (no upside-down, mirrored or repeated letters along the bottom), with a small simple icon in its center (a star, a heart or a tiny drawing of the product) and no other words; (3) only if there is an info line, a rounded pill sticker holding one info line.",
  "Every sticker has a thick white die-cut border and a soft drop shadow, as if really stuck on. Rotate each between -15 and +15 degrees, each in a different direction. Each slightly overlaps the product or the headline (stuck on, not floating apart) but never covers the product's key part, and stickers never overlap each other.",
  "Sticker colors: the poster's accent color plus one warm yellow (around #FFD84D). Every sticker carries real information from the given texts; no empty decorative stickers and no other badges, stamps or seals.",
];
/** O 손글씨 주석 */
const ANNOTATE_DESIGN = () => [
  "Technique: hand-drawn annotations, as if the owner wrote on the poster with a pen.",
  "Base: a warm, plain paper-colored background. In the middle, the product as a real photograph, very large and clear (about 55-65% of the poster's height): a cut-out with a soft contact shadow, or inside one neat rectangular photo area. The headline at the top in a clean bold modern Korean gothic; its one key word gets a yellow highlighter stroke that covers only the lower half of the letters.",
  "Handwritten notes: write the info lines as two or three short notes in a casual Korean pen-script handwriting, all in ONE pen color (a warm red around #E2483D, or a dark brown), each tilted slightly, alternating directions (a small tilt only). From each note a hand-drawn curved arrow with a short hooked tip points to a DIFFERENT part of the product and stops at the product's edge, never crossing over it. Every handwritten Korean letter must still be correct and readable.",
  "Draw one hand-drawn wobbly circle around the price (its start and end slightly overlap, not a perfect circle); the price itself stays in clean gothic type. If there is no price, circle the most important given info line instead and never invent a price-like phrase. Add two or three tiny hand-drawn sparkles or plus marks in empty space. Hand-drawn lines are naturally a little shaky, never ruler-straight.",
  "Handwriting is only for the notes: the headline, price and shop name stay in clean gothic type. At most five hand-drawn marks in total (arrows, circle and sparkles). The shop name small at the bottom.",
];
/** P 듀오톤 (음식은 상품만 원래 색) */
const DUOTONE_DESIGN = () => [
  "Technique: duotone. A full-bleed photograph of the product in a simple setting covers the whole poster, with the product very large and close (about 60-70% of the poster's height), toned as a duotone: its shadows in ONE dark color (lightness about 15-25%: deep navy, deep purple, deep green or wine) and its highlights in ONE light color (lightness about 70-90%: peach, mint or pale yellow), with the contrast boosted first so it is crisp, not muddy.",
  "If the product is food or a drink, keep the product itself in its true, appetizing natural colors and apply the duotone only to everything around it, so it pops as the one natural-color element. Everything around it must stay a visible photograph (a table, a wall, light and shadow) toned in the two duotone colors, never a flat solid color.",
  "Typography: the headline huge and short in a heavy modern Korean display gothic, in the light duotone color or white, set over the darkest area of the photo. The price is the one element in pure white, large. A small letter-spaced label above the headline; the other info small at the bottom with the shop name. No boxes or panels behind text.",
  "Only the two duotone colors and white in the whole poster (plus the product's own colors for food). No stickers, doodles or extra shapes.",
];
/** Q 영수증 (가게 이름 → 머리글 → 점선 → 품목 → 점선 → 바코드 → THANK YOU) */
const RECEIPT_DESIGN = () => [
  "Technique: receipt mock-up. Background: one strong flat solid color from the product's color family. On it, a paper receipt in warm ivory (around #FFFDF8, not pure white) with a torn zigzag bottom edge, tilted 3-5 degrees counterclockwise, with a soft realistic shadow, about 55-65% of the poster's width.",
  'Print on the receipt in a clean Korean gothic, top to bottom in exactly this order like a real receipt: the shop name large and centered; the label small and centered; a dashed line; the headline lines as the main item rows in bold, bigger than the other rows, the last one with the price at the right end joined by a dotted leader line; the info lines as smaller item rows without prices; a dashed line; a barcode made only of black vertical bars with NO digits under or beside it; the English words "THANK YOU" small and letter-spaced at the bottom.',
  "Next to the receipt, the product large as a clean cut-out photograph with a soft contact shadow, slightly overlapping the receipt's edge.",
  "Never print anything that looks like a real payment record: no card number, approval number, business number, date, time, quantity, total, tax or order number.",
];
/** R 반복 패턴 배경 + 흰 카드 */
const PATTERN_DESIGN = () => [
  "Technique: repeat pattern background with a card. Background: a light solid color (a pale tint complementary to the product's color) covered edge to edge by a repeat pattern of small copies of the product as simple cut-outs: each copy 8-12% of the poster's width, spaced at least 50-70% of its own size apart, in a half-drop arrangement (every other row shifted by half a step), each copy rotated slightly differently between -18 and +18 degrees.",
  "Lay a 30-50% translucent veil of the background color over the pattern so it recedes behind the card. If the product's outline is complex (a person, a room, a landscape, a service), use a simple related small object for the pattern instead.",
  // 2026-11-20 사용자 "네일은 반복 기법이 너무 이상하다": 잘린 손·머리카락이 무늬로 깔림
  "Never repeat body parts (hands, fingers, faces, heads or hair) in the pattern: for a nail salon use tiny nail-polish bottles or small gems, for a hair salon small combs or scissors, for a skin or beauty shop small cream jars; the person or hand appears only once, inside the card.",
  "In the center, one large white rounded card with a big soft shadow, clearly lifted off the pattern, holding ALL the texts and the product: the label small and letter-spaced in the accent color, then the large bold headline in a heavy modern Korean display gothic, then one short line, then the product large as the same cut-out as in the pattern with a soft contact shadow (at least 40% of the card's height), then the price, then the info lines small, then the shop name small at the bottom. No text outside the card.",
  "No stickers or doodles.",
];
const TECH_DESIGNS: Record<(typeof TECH_LOOKS)[number], (a: FullAspect) => string[]> = {
  arch: ARCH_DESIGN,
  halves: HALVES_DESIGN,
  bento: BENTO_DESIGN,
  sticker: STICKER_DESIGN,
  annotate: ANNOTATE_DESIGN,
  duotone: DUOTONE_DESIGN,
  receipt: RECEIPT_DESIGN,
  pattern: PATTERN_DESIGN,
};
/**
 * S 레트로 포스터 (2026-11-20 디자이너 추천 "요새 유행하는 레트로 기법", 사용자가 예시 포스터 한 장을 보여 줌).
 * 예시에서 기법만 옮긴다: 두 줄 테두리 · 바랜 단색 면을 곧은 선으로 나눔 · 종이 질감과 인쇄 입자 · 각진 검은 그림자 ·
 * 두껍고 둥근 옛 간판 글씨 제목 + 작은 영어 한 단어 · 세로쓰기 상자 · 선만 있는 기울인 도장 가격.
 * 예시의 상품·문구·색 조합·자리는 따라 하지 않는다 (원칙 docs/design/techniques/09_retro.md).
 */
function retroDesign(word: string, q: (t: string) => string): string[] {
  return [
    "Technique: Korean retro poster (newtro): a vintage offset-printed shop poster from the 1970s-80s, reinterpreted cleanly for today.",
    "Frame: a thin double-line border runs around the whole poster, inset from the edges, like an old printed bill.",
    "Background: two or three flat, slightly faded color blocks with hard straight edges and no gradients: a warm paper cream plus one or two muted colors that suit the product (for example mustard, teal, brick red, olive or dusty pink), split by one straight horizontal or diagonal edge like a wall and a floor. A visible paper texture and a light print grain, with colors very slightly off-register like a risograph or offset print.",
    "The product is a real, sharp cut-out photograph, very large in the middle (about 60-70% of the poster's height), standing on the floor block, with a flat, hard-edged geometric cast shadow in black or a very dark tone falling diagonally behind it (a graphic shadow shape, not a soft blur).",
    "Typography: the headline huge at the top in a heavy, rounded retro Korean display typeface (thick strokes, slightly condensed, like a vintage sign painter's lettering), in a bold color that contrasts with the background" +
      (word
        ? `, and directly under it the English word ${q(word)} small in a clean condensed sans-serif, spelled exactly ${q(word)}`
        : "") +
      ". One short info line (or the label) is set vertically, Korean vertical writing from top to bottom, inside a tall, thin double-outlined box along one side of the product. The price sits inside a tilted, outlined oval stamp (line only, like a rubber stamp, not a filled sticker) near the product. The other info lines small at the bottom with the shop name.",
    "At most three colors plus black and the paper cream in the whole poster. No gradients, glow, 3D effects, emoji, doodles or glossy modern effects.",
  ];
}
const isTech = (look: FullLook): look is (typeof TECH_LOOKS)[number] =>
  (TECH_LOOKS as readonly string[]).includes(look);
/** 기법이 허락하는 영어 낱말 (영수증 맨 아래) — 다른 기법은 영어 장식 글자 금지 그대로 */
const TECH_ENGLISH: Partial<Record<FullLook, string>> = { receipt: "THANK YOU" };
/** 필름 입자 세기: 실사 콜라주(D) 14, 레트로는 인쇄 느낌 10, 기법 8가지는 설명 묶음의 공통 마감 "아주 옅은 그레인" 8 */
export function grainFor(look: FullLook): number {
  return look === "real"
    ? 14
    : look === "retro"
      ? 10
      : isTech(look)
        ? 8
        : isReferenceLook(look)
          ? referenceGrain(look)
          : 0;
}

const FREE_DESIGN = [
  "Design freedom: you are the art director of a top Korean food and lifestyle advertising studio. Design the layout, typography and composition from scratch for the strongest, most appetizing poster.",
  "Typography: set the headline as expressive Korean hand-lettering or brush calligraphy (it may mix two harmonious colors and carry a hand-drawn underline or small flourish). Keep every other text clean and easy to read. Every letter must stay crisp and correct.",
  // 2026-11-20 테스터 의견 → 감성 사진 = 사진이 화면 전체를 덮은 버전 (매거진 커버의 누끼와 짜임이 확실히 다르게)
  "Composition: ONE full-bleed photograph covers the entire poster from edge to edge, with no flat color panels, frames, borders or empty plain areas: the product in a real, inviting setting that suits the shop (a cafe table by a window, a restaurant counter, a salon station, a flower shop shelf…), shot like a magazine lifestyle photo with natural light and a shallow depth of field.",
  "Make the product the hero inside that photograph: very large, about 60-70% of the poster's height, photographed in the same light as the scene (not a cut-out sticker). Nothing else on the table or around it that the texts do not name, and nothing floating in the air.",
  // 한눈에 읽히는 순서 (2026-11-19 사용자 "E 반응이 괜찮은데 조금 더 직관적이게": 상품이 작고 정보 글이 흩어져 있었음)
  "Reading order, so a passer-by gets it in two seconds: the headline at the top; the product big in the middle; the price large right next to or just below the product; the short info lines grouped together as one label, tag or badge (not scattered); the shop name once, small and centered at the top or the bottom. The texts sit directly on the photograph in its calmer areas; keep them readable with a soft natural shade or light gradient in the photo behind them or a gentle text shadow, not with solid boxes. At most three decorations in total, matching the season and theme.",
  "Photography: a real, appetizing commercial photograph with soft natural light and one cohesive palette with rich, saturated product colors; the setting stays calm and slightly out of focus so the product and texts stand out. No readable signs, menus, packaging text or brand names in the scene.",
];
/**
 * 사진 먼저로 고른 장면 사진 (2026-11-25 실제 사이트: 위에서 내려다본 돌판 사진을 골랐는데 배경을 지우고 나무 탁자 위로 옮겨 그림 → 사장님이 고른 사진이 바뀜).
 * 사진 계열 디자인(풀 사진 등)은 배경을 지우지 않고 그 사진 그대로 쓴다. 오려 붙이는 디자인(매거진 커버·컬러 블록 등)은 예전처럼 상품만.
 */
const SCENE_FROM_PHOTO =
  "The second image is the finished photograph the shop owner chose for this poster. Use it as the poster's photograph exactly as it is: the same dish, camera angle, setting, background, light and colors. Do not re-stage it, move the dish to another place, change the angle or swap the background. Fill the photo area of the layout with it (for a full-photo design, the whole poster, cropping only at the edges), and keep each text over a calm part of the photo with strong contrast (a soft shade behind the text is fine).";
/** E + 사장님 사진: 사진 속 상품을 그대로 다시 그린다 (2026-11-19 사용자 "실제 사진을 주면 최대한 비슷하게") */
const PRODUCT_FROM_PHOTO =
  "The product is the one in the second image, a real photo of the shop's actual product. Recreate THAT exact product faithfully as the hero: the same container or plate shape and size ratio, the same colors, layers, toppings, garnish and details. Do not swap it for a prettier generic version. You may give it the poster's lighting and, only where the technique shows a scene, a clean new setting; where the technique asks for a plain, studio or flat color background, keep that background and show the product as a clean cut-out with no table, surface or scenery. It must look like the same item a customer will receive.";
/**
 * 업종마다 주인공 (2026-11-20 사용자 "헤어는 본인 얼굴 모델을 쓰는 경향, 머리카락만 띡 하는 건 별로" · "네일은 매니큐어가 아니라 네일을 받은 손을 강조").
 * 분석이 정한 subject 에도 같은 규칙이 있지만(analyze.ts), 그림 지시문에서 한 번 더 못 박는다. industry = 분석의 영어 업종.
 */
export function industryHero(industry: string): string {
  const i = industry.toLowerCase();
  if (/hair|barber|헤어|미용실/.test(i))
    return "For a hair salon the hero is a model wearing the hairstyle: a natural, attractive young adult, head and shoulders with the face clearly visible and a soft smile, the hair glossy and styled; never hair alone, a wig or a hairpiece. The model is an AI-generated person, not a real celebrity.";
  if (/nail|lash|네일|속눈썹/.test(i))
    return "For a nail or lash salon the hero is the finished result on a person: an elegant hand close-up showing the manicured nails clearly (or the eye area for lashes); polish bottles or tools are not the hero, at most one small prop.";
  return "";
}

/**
 * 상황별 주인공 (2026-11-20 상황별 홍보물, docs/agents/situations.md). 상품이 주인공이면 예전 지시문 그대로이고,
 * 숫자·사람·정보가 주인공이면 기법 설명의 "상품을 화면 높이 60~70%로" 같은 줄을 이 줄이 덮는다.
 */
export type SituationHint = {
  /** 상황 id (예: skin-welcome) — 업종 규칙의 크기 순서를 고를 때 */ id?: string;
  label: string;
  hero: "product" | "number" | "person" | "info";
};
const OVERRIDE =
  "This situation overrides any earlier instruction about the product's size or role.";
function situationLines(sit: SituationHint): string[] {
  if (sit.hero === "number")
    return [
      "The offer is the hero: the price or discount number is the boldest, largest element after the headline, impossible to miss from a distance. The product or service still appears, but as a supporting visual (about 35-45% of the poster's height), never crowding the offer.",
      OVERRIDE,
    ];
  if (sit.hero === "person")
    return [
      "This poster introduces a real staff member of this shop. The hero is the exact person in the second image: keep their face, facial features, hair, skin tone, body shape and clothing exactly as photographed. Do not redraw, beautify, age, swap or replace the person, and do not add any other person. Present them as a clean, dignified portrait (head and shoulders or upper body, about 55-65% of the poster's height) in the technique's style, with the name and details as the text.",
      OVERRIDE,
    ];
  if (sit.hero === "info")
    return [
      "This is an information notice, not a product ad: the hero is the information. Make the headline very large, then set the info lines as a clean, well-spaced list or checklist that is easy to read at a glance. Instead of a big product, use at most one calm, simple supporting visual (a soft illustration or one related object, about 25-35% of the poster's height).",
      // 2026-11-20 병원 레퍼런스: 차분한 도식 그래픽은 실제 병원 포스터에도 쓰인다 (P-029)
      "Never draw realistic body parts or organs, medical procedures, patients, before/after comparisons, medicine, pills or injections; a calm, simplified schematic diagram is acceptable.",
      OVERRIDE,
    ];
  return [];
}

/**
 * 지어 넣는 문구 금지 (2026-11-28 P-017, 카피·디자인 기준집 3장 "가게 고유 정보 없음" · 5장 "주문에 없는 원산지를 추가하지 마세요").
 * 예전(2026-11-19 "감성 문구 허용")에는 감성 문구 두 개를 허용해 "몸과 마음을 녹이는 한 그릇" 같은 어느 가게에나 붙는 줄이 손님 홍보물에 들어갔다.
 */
export const NO_OWN_COPY =
  "Write no slogans, taglines, praise or mood lines of your own: every Korean word on the poster comes from the given texts. Never add a place of origin, ingredient, recipe, freshness, facility or quality claim that is not in the given texts. Print every text exactly as given, never turned into a sentence: no sentence endings (such as ~요 or ~다) and no final period added.";

/**
 * 문장 끝맺음 검사 (순수 계산, P-026 2026-11-29 대표 "포스터에는 문장을 넣지 마"): 넣은 글에 없는 문장 끝맺음 줄이 그림에 생기면 틀림
 * (넣은 글에 끝맺음을 붙인 줄 포함). 사장님이 "이 글로 만들까요?"에서 일부러 남긴 문장은 넣은 글에 있으므로 통과.
 */
export function sentenceProblems(texts: string[], seen: string[]): string[] {
  const core = (t: string) => flat(t.replace(/^\s*~+/, "").replace(/[.!~?]+$/, ""));
  const given = texts.filter(isSentence).map(core);
  return seen
    .filter(
      (l) =>
        isSentence(l.replace(/^\s*~+/, "")) &&
        !given.some((g) => g.includes(core(l)) || core(l).includes(g)),
    )
    .map((l) => `문장 끝맺음 줄: ${l}`);
}

/**
 * 가격 칸이 빈 주문 (P-022 운영 시험 2026-11-29: 제목 "쯔유 오뎅탕 2,000원 / 새로 나왔어요"에 금액이 있고 가격 칸은 빔 →
 * 컬러 블록이 기법 줄 "The price in a bold rounded pill"대로 제목의 2,000원을 알약으로 하나 더 그림). 기법 줄의 가격 자리는 이때 쓰지 않는다.
 */
export const NO_PRICE =
  "There is no separate price: every amount appears only inside its given text, once. Do not add a price pill, badge, circle or band, and never repeat an amount from the headline or another line.";

/** 조건마다 그림 방향 한 줄 */
function artFor(look: FullLook, art: FullArt): string {
  if (look === "plain" || look === "owner") return PLAIN_ART;
  if (look === "real") return REAL_ART;
  return FULL_ARTS[art];
}

/** 밑그림 배치마다 주인공 자리 (밑그림의 글 자리와 같이 알려 준다, 2026-11-17 배치 여섯 가지) */
export const FULL_LAYOUT_HINTS: Record<DraftLayout, string> = {
  left: "Layout: the text column is on the left; the hero sits in the open area on the right.",
  right:
    "Layout: the text column is on the right, right-aligned; the hero sits in the open area on the left.",
  center:
    "Layout: the text is centered at the top; the hero is large and centered below it, above the price band.",
  heroTop:
    "Layout: the hero is large in the upper part of the image; the text block sits at the lower left, just above the price band.",
  card: "Layout: the scene and the hero fill the whole background; the text sits on the clean white rounded card at the top-left, which stays a solid, readable card.",
  split:
    "Layout: the solid color panel on the left half holds the text; the right half is the scene with the hero. Keep the panel a clean solid color block.",
};

const FORMAT: Record<FullAspect, string> = {
  "1:1": "a square (1:1)",
  "4:5": "a vertical (4:5)",
  "3:4": "a vertical poster (3:4)",
  "16:9": "a wide horizontal (16:9)",
  "9:16": "a tall vertical (9:16)",
  "21:9": "a very wide horizontal banner strip (21:9)",
};
/**
 * 온라인 크기 짜임 (2026-11-20 P-031): 기법 지시문은 세로 포스터 기준이라 가로형·세로형에만 한 줄 덧붙여 바로잡는다.
 * 가로형 = 상품과 글을 옆으로 나란히 · 세로형 = 휴대폰 스토리 화면의 위아래 버튼 자리를 비움.
 */
const FORMAT_RULES: Partial<Record<FullAspect, string>> = {
  "16:9":
    "Wide format: this is a horizontal web banner, not a tall poster. Place the product and the text group side by side (the product on one side, the texts on the other) across the full width, and shrink any frame, arch or shape described above so it fits the height. Keep every text clearly inside the edges.",
  "21:9":
    "Very wide strip format: this is a long horizontal web banner, not a tall poster. Place the product and the text group side by side across the full width, keep the text group compact (at most four lines) and well inside the top and bottom edges, and shrink any frame, arch or shape described above so it fits the low height.",
  "9:16":
    "Tall story format for a phone screen: the phone's buttons cover the top and bottom of the screen, so keep every text and the price inside the middle part (roughly the middle two-thirds); only background and the product may reach the top and bottom edges. These proportions are guidance, not text.",
};
const clean = (t: string, max: number) =>
  t
    .replace(/["\n\r]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

/** 가격 줄 지시 (2026-11-17 시험: 정가가 없는데 판매가에 줄을 긋거나, 같은 가격을 줄 그은 채 하나 더 그린 일이 8장 중 2장) */
function priceLines(price: string, was: string, q: (t: string) => string): string[] {
  const out = [
    "Keep the band at the bottom that holds the shop name and the price. The selling price is drawn bigger than the band and breaks out above the band's top edge, exactly as in the draft, so it pops out and catches the eye. Keep that.",
  ];
  if (!price) return out;
  if (was)
    out.push(
      `Only ${q(was)} has a strike-through line: it is the original price, small, inside the band. ${q(price)} is the price the customer pays: never draw any line through it. ${STRIKE_RULE}`,
    );
  else
    out.push(
      `There is no original price. Do not draw a strike-through line or any line through ${q(price)}, and do not draw ${q(price)} or any other price a second time.`,
    );
  return out;
}

/** 넣을 글 줄 (새 디자인 · 합치기가 같이 씀) */
function mustTextsLine(texts: string[], q: (t: string) => string, signature = true): string {
  return `The poster must contain these texts, each exactly once, with every Korean letter and number EXACTLY as given (same characters, same order, no translation, nothing added inside them): ${texts.map(q).join(", ")}.${signature ? " The shop name may also appear once more as a small signature." : ""} Never print any other text or phrase twice.`;
}
/** 가격 줄 (2026-11-28 가격 두 번: 기법 · 상황 · 업종 줄이 가격에 자리를 따로 줄 수 있어 한 자리만 고르게 · 가격 칸이 비면 NO_PRICE) */
function priceOnceLine(price: string, was: string, q: (t: string) => string): string {
  if (!price) return NO_PRICE;
  return `Show ${q(price)} exactly once on the whole poster, large and prominent, in one place only: if the lines above give the price more than one spot (under the headline, beside the product, in a band, pill or badge), use just one of them.${was ? ` ${q(was)} is the original price: show it smaller with a strike-through line, and never draw a line through ${q(price)}. ${STRIKE_RULE}` : ` There is no original price: no strike-through line anywhere and no second price.`}`;
}

/**
 * 따라 그리기 (P-024, 2026-11-29): 사장님이 고른 시안의 배경(그림을 참고로) · 색(그 그림에서 뽑은 색만).
 * 그림은 밑그림(첫째) · 사장님 사진(있으면 둘째) 뒤에 붙는다. 색은 업종 팔레트 줄보다 뒤에 두어 그것을 이긴다.
 */
export type Prefer = { image?: string; colors?: string[] };
function preferLines(p: Prefer | undefined, afterPhoto: boolean): string[] {
  if (!p) return [];
  return [
    p.image
      ? `The ${afterPhoto ? "third" : "second"} image is a poster the owner liked. Take only its background and scene from it (the kind of setting, surface, light and photographic mood); lay out the texts and the product as this technique says, and ignore every text, number, badge and logo in that image.`
      : "",
    p.colors?.length
      ? `Color palette the owner chose (from a poster they liked): ${p.colors.join(", ")}. Use these for the background, panels and text colors (one of the first two as the main background color) — this overrides every color rule above, including the technique's own background color; the product keeps its real colors.`
      : "",
  ].filter(Boolean);
}

/**
 * 카드배너 묶음 (P-031 ①, 2026-12-01 대표 "추천대로 다 진행해"): 안쪽 장은 같은 묶음의 표지를 따라 그린다.
 * image = 표지 그림(참고 그림, 무료 체험이면 없음) · colors = 표지에서 뽑은 색. 짜임 · 사진 · 글은 따라 하지 않음
 */
export type Series = { image?: string; colors?: string[] };
const NTH = ["first", "second", "third", "fourth", "fifth"];
function seriesLines(s: Series | undefined, nth: number): string[] {
  if (!s) return [];
  return [
    s.image
      ? `The ${NTH[nth - 1] ?? `${nth}th`} image is the cover page of this same card-news series. Make this page look like the next page of that set: the same color palette, the same typeface style and weights, the same text colors, the same background treatment, photographic tone and margins. Do not copy its layout, its photograph, its texts, numbers or logos; lay out this page as the technique above says.`
      : "",
    s.colors?.length
      ? `Colors of this series (taken from its cover): ${s.colors.join(", ")}. Use them for the background, panels and text colors so this page matches the cover; the product keeps its real colors.`
      : "",
  ].filter(Boolean);
}

export type FullPromptInput = {
  /** 병원 시술 홍보의 "이름 | 설명" 항목 (texts 에도 따로따로) */ details?: [string, string][];
  /** 카드배너 묶음 표지 (P-031) */ series?: Series;
  /** 따라 그리기 (P-024) */ prefer?: Prefer;
  /** 가게 취향 한 줄 (tasteDraw tasteLine, 새로 그릴 때만) */ taste?: string;
  /** 디자인 요청 (사장님 말 그대로, 2026-12-04 대표) */ wish?: string;
  /** 다 그린 뒤 바탕색으로 늘릴 쪽 (P-027 webPlaces placeRoom) */ room?: "x" | "y" | null;
  texts: string[];
  art: FullArt;
  subject: string;
  /** 그림에 꼭 보여야 하는 것 (분석이 홍보마다 정함, 2026-12-04 대표 "임플란트는 치아가 보여야") */ focus?: string;
  industry: string;
  aspect: FullAspect;
  layout?: DraftLayout;
  price?: string;
  was?: string;
  look?: FullLook;
  heroPhoto?: boolean;
  /** 사진 먼저로 고른 장면 사진 그대로 (배경을 지우지 않음, 2026-11-25) */ photoScene?: boolean;
  /** G 배경 큰 글자 (영어 한 단어, 비우면 안 넣음) */ bigWord?: string;
  /** 상황별 홍보물 (2026-11-20) */ situation?: SituationHint;
  /** 주문서 업종 (2026-11-22 리서치 업종 규칙, industryDesign.ts) */ industryId?: IndustryId | "";
  /** 몇 번째 칸 (다시 받기면 더 큼) — 칸마다 팔레트·사진 방향을 돌림 */ variant?: number;
  /** 격자 카탈로그 칸 (메뉴 이름·가격, 2026-11-22) */ items?: GridItem[];
};

export function fullPrompt(input: FullPromptInput): string {
  const q = (t: string) => `"${t.replace(/"/g, "'")}"`;
  // 음식이면 주인공 설명의 김 말을 뺀다 (2026-11-25 "라멘 국물이 너무 AI 같다")
  const subject =
    input.industryId === "food"
      ? plainFoodSubject(clean(input.subject, 200))
      : clean(input.subject, 200);
  const industry = clean(input.industry, 60) || "local shop";
  const look = input.look ?? "now";
  const photo = Boolean(input.heroPhoto) && PHOTO_LOOKS.includes(look);
  // 장면 배경이 있는 조건(now·real)만 주인공이 화면 뒤까지 차도 된다
  const fill =
    look === "now" || look === "real" ? "It may fill the frame behind the layout, but it" : "It";
  const hero = photo
    ? PHOTO_HERO
    : subject
      ? `The hero of the image: ${subject}. (This is a description of what to depict, not text to draw.) Make it large and appealing in the open area of the layout. ${fill} must not cover any text.`
      : `Choose one clear hero subject that this ${industry} actually sells or offers, and make it large and appealing in the open area of the layout. It must not cover any text.`;
  if (FREE_LOOKS.includes(look)) return freePrompt(input, look, q, subject, industry);
  return [
    `${photo ? "The first image" : "This image"} is a flat typographic layout draft of ${FORMAT[input.aspect]} Korean promotional image for a ${industry}.`,
    "Re-design the WHOLE image into one finished, premium advertising image, at the level of a top Korean advertising design studio in 2026. It must look like a single designed and photographed or rendered piece, not like text boxes placed on top of a picture.",
    artFor(look, input.art),
    FULL_LAYOUT_HINTS[input.layout ?? "left"],
    ...[FORMAT_RULES[input.aspect] ?? ""].filter(Boolean),
    hero,
    `The image contains these texts: ${input.texts.map(q).join(", ")}. Keep every Korean letter and every number EXACTLY: the same characters in the same order, each text exactly once, fully legible with strong contrast, in roughly the same position and relative size as in the draft (the headline stays the largest text).`,
    "You may restyle the lettering to fit the art direction (weight, subtle texture, soft shadow, thin outline) and let the scene's light fall on it, but do not redraw any letter as a different character, do not translate, do not add or remove any character.",
    ...priceLines((input.price ?? "").trim(), (input.was ?? "").trim(), q),
    wishLine(input.wish ?? "", false),
    "Do not add any other text, numbers, prices, percentages, dates, logos, watermarks or badges. Packaging and labels in the scene stay blank or abstract, with no readable words or brand names.",
    photo ? "No people." : "No people unless the hero description asks for one.",
  ]
    .filter(Boolean)
    .join("\n");
}

/** E·F 지시문: 글 내용과 가격만 지키고 디자인은 자유롭게 */
function freePrompt(
  input: FullPromptInput,
  look: FullLook,
  q: (t: string) => string,
  subject: string,
  industry: string,
): string {
  const price = (input.price ?? "").trim();
  const was = (input.was ?? "").trim();
  const photo = Boolean(input.heroPhoto) && PHOTO_LOOKS.includes(look) && look !== "owner";
  // 배경 큰 글자는 영어 대문자 한 단어만 (글자 검사가 영어를 대조하지 않으므로 지시문에서만 막는다)
  // 영어 한 단어: 매거진 커버 = 배경 큰 글자, 레트로 = 제목 아래 작은 영어 (분석의 copy.word)
  const bigWord = WORD_LOOKS.has(look)
    ? (input.bigWord ?? "")
        .replace(/[^A-Za-z]/g, "")
        .toUpperCase()
        .slice(0, 14)
    : "";
  // 에스테틱 두 디자인만 정해 둔 영문 제목 (2026-12-04 대표 승인)
  const english = EST_WORD_LOOKS.has(look)
    ? estWords(look, input.situation?.id, input.texts)
    : (TECH_ENGLISH[look] ?? "");
  const opening = isCardLook(look)
    ? cardOpening(FORMAT[input.aspect], input.industry, true, photo)
    : look === "nodraft"
      ? `Create ${FORMAT[input.aspect]} finished Korean promotional poster image for a ${industry}.`
      : `${photo ? "The first image" : "This image"} is a rough draft of ${FORMAT[input.aspect]} Korean promotional image for a ${industry}. Use it ONLY for its content (which texts, which product); do not copy its layout, fonts, colors, boxes or band.`;
  const sit = input.situation;
  const person = sit?.hero === "person";
  // 웹배너 (P-027): 이벤트 종류가 주인공 줄을 정하고, 웹배너 틀은 업종 규칙 · 업종 모델 · 16:9 공통 줄 없이 자기 가로 짜임
  const web = isWebLook(look);
  const ev = webEventById(sit?.id);
  // 상품 종류 (P-030 레퍼런스 세트): 사장님이 적은 상품 → 넣을 글 → 업종. 3D 혜택 물건은 없앰 — 상품은 늘 실사
  const kind = web ? webGoodsKind(input.subject, input.texts, input.industryId) : undefined;
  // 카드뉴스 새 엔진 — 정보형 (2026-12-01 대표, 관리자 시험): 카드 짜임이 자리 · 글꼴을 정하고 업종 규칙 · 업종 모델 · 크기 공통 줄은 붙이지 않음 (웹배너와 같게)
  const card = isCardLook(look);
  // 의료 기법은 상품 주인공이 없다 — 분석이 정한 주인공 설명(의사·환자 장면 등)도 쓰지 않는다
  // 의료 업종이면 기법과 상관없이(미니멀 등) 같은 규칙 (2026-11-22 사용자 결정 11 "AI 로 만든 인물·진료실 사진 막기": 한빛 내과 미니멀 결과에 AI 의사·진료실)
  const medIndustry = input.industryId === "clinic" || isMedicalIndustry(industry);
  const med = isMed(look) || medIndustry;
  // 큰 날짜도 배경 사진이 있다 (2026-11-24 사용자) — 사진 속 상품 설명은 다른 기법과 같이 넣는다
  // 상업 레이아웃은 주인공을 레이아웃이 정한다 (2026-11-24 헬스 시험: 분석의 "헬스장 내부" 설명을 따라 사람 없는 빈 헬스장)
  const hero =
    person || med || ((PROMO_LOOKS.has(look) || EST_LOOKS.has(look)) && !photo)
      ? ""
      : photo
        ? input.photoScene
          ? SCENE_FROM_PHOTO
          : PRODUCT_FROM_PHOTO
        : subject
          ? `The product (hero): ${subject}. (A description of what to depict, not text to draw.)`
          : `Choose the one product this ${industry} sells that the texts are about, and make it the hero.`;
  // 주인공을 짜임이 정하는 에스테틱 · 헬스 디자인도 무엇을 홍보하는지는 보이게 (병원은 medDesign 이 맡음, 나머지 업종은 상품 설명이 이미 주인공)
  const focus = photo || person ? "" : clean(input.focus ?? "", 200);
  const focusLine =
    focus &&
    !med &&
    (EST_PEOPLE.has(look) || (PROMO_LOOKS.has(look) && industryHasPerson(input.industryId)))
      ? `What this poster advertises must be recognizable from the picture alone: ${focus}. (A description of what to depict, not text to draw.) Pose and crop the person so that it is clearly visible, sharp and one of the largest things in the picture; an object is in use by the person or stands large beside them. This wins over the pose, crop and props described above.`
      : "";
  // 업종 규칙 (2026-11-22 리서치): 주인공·각도·크기 · 팔레트 · 글꼴 · 상황별 크기 순서 · AI 티 피하기
  // 헬스장인지 필라테스·요가인지는 사장님 글(가게 이름·문구)로만 — 업종 설명은 "fitness, pilates and yoga"처럼 늘 둘 다 들어 있다 (2026-11-24 헬스 시험)
  const hint = input.texts.join(" ");
  const rules =
    web || card
      ? []
      : industryLines(input.industryId, {
          situation: sit?.id,
          variant: input.variant,
          photo,
          person,
          info: sit?.hero === "info" || OWN_FRAMING.has(look),
          medical: med,
          hint,
          subject: input.subject,
        });
  // 상업 레이아웃 (2026-11-24): 레퍼런스처럼 "이벤트 혜택" "가격 안내" 같은 숫자 없는 구역 이름 두 개까지
  const sectionLabels = PROMO_LOOKS.has(look)
    ? ", at most two short generic section labels without numbers (such as 이벤트 혜택, 가격 안내, 상담 문의)"
    : "";
  // 사람 소개면 업종 모델(헤어 AI 모델 등)을 쓰지 않는다 — 사장님이 올린 그 사람만. 업종 규칙이 주인공을 정하면 그쪽을 쓴다
  const ruleHero = rules.length > 0 && !person && !photo && sit?.hero !== "info";
  const modelHero = person || ruleHero || web || card ? "" : industryHero(industry);
  const withPeople = EST_LOOKS.has(look)
    ? EST_PEOPLE.has(look) || person || photo
    : Boolean(modelHero) || person || (ruleHero && industryHasPerson(input.industryId));
  const medModel = MED_PEOPLE.has(look);
  const medNoPeople = medIndustry && !photo && !medModel ? MED_NO_PEOPLE : "";
  return [
    opening,
    // 상황 이름은 넣을 글에 있을 때만 (2026-11-28: 없는데 따옴표로 넘기면 그림 AI 가 가장 큰 제목으로 찍음 — 상황 칸을 비우면 머리글이 분석 꼬리표 · C12 가 머리글을 뺌 · 사장님이 고침)
    sit && input.texts.some((t) => flat(t).includes(flat(clean(sit.label, 30))))
      ? `This poster announces: ${q(clean(sit.label, 30))}.`
      : "",
    ...(look === "fit"
      ? fitDesign(industry)
      : look === "studio"
        ? studioDesign(bigWord, q)
        : look === "retro"
          ? [...retroDesign(bigWord, q), ...TECH_COMMON]
          : web
            ? webDesign(look, input.texts, q, {
                photo,
                subject: input.subject,
                kind,
                aspect: input.aspect,
              })
            : /* 음식 카드는 음식 실사 줄 + 주문한 것만 (P-030 카드 시험 CN1: 찌개 표지에 주문에 없는 반찬 · 밥) */ card
              ? [
                  ...cardDesign(look, input.texts, q),
                  ...(input.industryId === "food"
                    ? [
                        ...foodRealLines(`${input.subject} ${input.texts.join(" ")}`),
                        photo ? FOOD_PHOTO_ONLY : FOOD_ONLY_ORDERED,
                      ]
                    : []),
                ]
              : isReferenceLook(look)
                ? referenceDesign(look, {
                    aspect: input.aspect,
                    word: bigWord || english,
                    items: input.items ?? [],
                    q,
                    industry: input.industryId ?? "",
                    gym: fitnessKind(hint) === "gym",
                  })
                : isMed(look)
                  ? medDesign(look, {
                      texts: input.texts,
                      hint: `${hint} ${industry}`,
                      situation: sit?.id,
                      variant: input.variant,
                      photo,
                      person,
                      focus,
                      details: input.details,
                    })
                  : isTech(look)
                    ? [...TECH_DESIGNS[look](input.aspect), ...TECH_COMMON]
                    : (LOOK_DESIGNS[look] ?? FREE_DESIGN)),
    web || card ? "" : (FORMAT_RULES[input.aspect] ?? ""),
    hero,
    focusLine,
    web && photo ? WEB_PHOTO_ONLY : "",
    roomLine(input.room),
    modelHero,
    medNoPeople,
    ...rules,
    ...(ev
      ? webEventLines(ev, input.texts, q, price, was)
      : /* 의료 기법은 안내 짜임을 스스로 정한다 (정보형 공통 줄의 '그림 하나'와 부딪힘) */ sit &&
          !(isMed(look) && sit.hero === "info")
        ? situationLines(sit)
        : []),
    // 가게 취향 (2026-12-04): 업종 · 기법의 색 규칙을 이기고, 이번 주문에서 고른 배경 · 색(아래 줄)에는 진다. 카드뉴스는 묶음의 표지를 따름
    card ? "" : (input.taste ?? ""),
    // 디자인 요청: 위 색 · 배경 · 글씨 · 짜임 줄을 모두 이긴다
    card ? "" : wishLine(input.wish ?? "", photo && Boolean(input.photoScene)),
    ...preferLines(input.prefer, look !== "nodraft" && Boolean(input.heroPhoto)),
    // 그림 순서: 밑그림 → 사장님 사진 → 좋아한 그림 → 표지 (fullRender srcs 와 같게)
    ...seriesLines(input.series, 2 + (input.heroPhoto ? 1 : 0) + (input.prefer?.image ? 1 : 0)),
    // 웹배너 틀은 가게 이름 서명을 다시 넣지 않는다 (P-027 시험 2026-12-01: 서명 허용으로 가게 이름이 두 번)
    mustTextsLine(input.texts, q, !(web || card || isMed(look))),
    priceOnceLine(price, was, q),
    NO_OWN_COPY,
    `Apart from the given texts${sectionLabels}${bigWord ? ` and the ${look === "studio" ? "background" : "English"} word ${q(bigWord)}` : ""}${english ? ` and the words ${q(english)}` : ""}, add no other words, numbers, prices, percentages, dates, logos or watermarks. ${bigWord || english ? "No other English words." : "Short English decoration words are not allowed either."}`,
    // 2026-11-20 버거 시험: 듀오톤·미니멀이 포스터를 벽에 붙인 목업 사진으로 그림 · 풀 사진 뒤에 흐린 사람
    "The poster design itself fills the whole image edge to edge. Never show it as a mockup: no printed sheet, paper edge, frame, wall, table or shadow around the poster.",
    medModel
      ? photo
        ? "No people besides the one in the second image, not even blurred in the background."
        : MED_MODEL_RULE
      : med && !person
        ? "No people at all, not even blurred in the background."
        : withPeople
          ? "No other people, not even blurred in the background."
          : webModel(kind, photo)
            ? "No other people besides the one model wearing the product, not even blurred in the background."
            : `No people, not even blurred in the background, unless the product description${input.wish ? " or the design request" : ""} asks for one.`,
  ]
    .filter(Boolean)
    .join("\n");
}

const READ =
  "이 그림에 보이는 한글·숫자·기호 글자를 모두, 위에서 아래 순서로 줄마다 하나씩 보이는 모양 그대로 옮겨 적어 주세요. 같은 글이 두 번 보이면 두 번 적습니다. 가운데 줄(취소선)이 그어진 글은 맨 앞에 ~ 를 붙여 적습니다 (예: ~12,000원). 뜻이 통하게 고치거나 추측하지 말고, 뭉개져 알아볼 수 없는 글자는 그 자리에 ? 를 씁니다.";

const PERSON =
  "사진처럼 그린 사람이 있으면 얼굴이 차지하는 자리 [왼쪽, 위, 오른쪽, 아래] (그림 크기의 %, 얼굴이 안 보이면 몸). 손만 보이거나 사람이 없으면 빈 배열";

const flat = (t: string) => t.normalize("NFC").replace(/\s+/g, "");

/**
 * 금액 검사 (순수 계산, P-022 2026-11-29): 넣은 글보다 많이 그린 금액은 틀림. 가격 칸이 비면 판매가 검사가 세지 않아
 * "오픈이벤트 맛보기 오뎅탕 2000원" 줄 + 큰 "2,000원"처럼 같은 금액을 두 번 그려도 통과할 수 있었다.
 * 쉼표·띄어쓰기는 무시. 넣은 글에 없는 금액은 "새 숫자" 검사가, 판매가·정가는 priceProblems 가 맡는다.
 */
export function amountProblems(
  texts: string[],
  seen: string[],
  price: string,
  was: string,
): string[] {
  const amounts = (t: string) =>
    (t.replace(/~/g, "").match(/\d[\d,]*\s*원/g) ?? []).map((a) => a.replace(/[,\s]/g, ""));
  const tally = (list: string[]) => {
    const m = new Map<string, number>();
    for (const t of list) for (const a of amounts(t)) m.set(a, (m.get(a) ?? 0) + 1);
    return m;
  };
  const skip = new Set([...amounts(price), ...amounts(was)]);
  const given = tally(texts);
  const out: string[] = [];
  for (const [a, n] of tally(seen)) {
    const g = given.get(a) ?? 0;
    if (g > 0 && n > g && !skip.has(a))
      out.push(`${Number(a.slice(0, -1)).toLocaleString("ko-KR")}원 금액이 ${n}번 나옴`);
  }
  return out;
}

/**
 * 가격 줄 검사 (순수 계산): 읽은 글 중 "~" 가 붙은 것 = 가운데 줄이 그어진 글.
 * 판매가에 줄이 그어졌거나, 판매가가 넣을 글보다 많이 나오거나, 정가에 줄이 없으면 틀림.
 * texts = 넣을 글: 판매가가 다른 넣을 글 안에도 있으면(큰 가격 + "2인 29,000원" 줄) 그 수만큼은 나와도 된다 (2026-11-25 닭볶음탕).
 */
export function priceProblems(
  price: string,
  was: string,
  seen: string[],
  texts: string[] = [],
): string[] {
  const out: string[] = [];
  // 금액은 쉼표 없이 견줌 (P-024 운영 시험: 옛 줄 "오뎅탕 2000원"이 판매가 "2,000원"과 쉼표만 달라 세지 못함)
  const num = (t: string) => flat(t).replace(/(\d),(?=\d)/g, "$1");
  const p = num(price);
  const w = num(was);
  if (!p) return out;
  const hasPrice = (t: string) => t.includes(p) && !(w && t.includes(w) && w.includes(p));
  const lines = seen.map((s) => ({ struck: /^\s*~/.test(s), text: num(s.replace(/^\s*~+/, "")) }));
  const withPrice = lines.filter((l) => hasPrice(l.text));
  const allowed = Math.max(1, texts.map(num).filter(hasPrice).length);
  if (withPrice.some((l) => l.struck)) out.push(`판매가 ${price}에 줄이 그어짐`);
  if (withPrice.length > allowed) out.push(`판매가 ${price}가 ${withPrice.length}번 나옴`);
  if (w && !lines.some((l) => l.struck && l.text.includes(w))) out.push(`정가 ${was}에 줄이 없음`);
  return out;
}

/**
 * 같은 글 되풀이 검사 (2026-11-20 업종별 예시 시험: 헤어 풀 사진이 가게 이름 알약을 여섯 번 깔고, 미니멀이 머리글·문구를 두 번씩 씀).
 * 넣은 글 하나가 읽은 줄에 세 번 넘게 나오면 틀림 (가게 이름은 작은 서명으로 한 번 더 허용이라 두 번까지는 통과).
 */
/**
 * once = 사장님이 적은 줄 (상황 칸 값·혜택·기간): 한 번만 나와야 하고, 끝이 잘린 되풀이(앞 60% 가 같은 줄)도 센다
 * (2026-11-20 상황별 시험: 휴무 날짜 줄이 두 번, 한 번은 끝이 잘림). 나머지 글은 가게 이름 서명처럼 두 번까지 괜찮다.
 */
export function repeatProblems(texts: string[], seen: string[], once: string[] = []): string[] {
  const lines = seen.map((s) => flat(s.replace(/^\s*~+/, "")));
  const strict = new Set(once.map(flat));
  const out: string[] = [];
  const count = (f: string, only: boolean) => {
    const head = only && f.length >= 8 ? f.slice(0, Math.ceil(f.length * 0.6)) : f;
    return lines.filter((l) => l.includes(head)).length;
  };
  for (const t of texts) {
    const f = flat(t);
    if (f.length < 2 || strict.has(f)) continue;
    const n = count(f, false);
    // 다른 넣을 글도 그 낱말을 품고 있으면 그만큼은 나와도 된다 (2026-12-04 임플란트: "치아"가 넣은 글 셋에 있음)
    if (n > Math.max(2, texts.filter((x) => flat(x).includes(f)).length))
      out.push(`${t}가 ${n}번 나옴`);
  }
  // 사장님이 적은 줄·값은 한 번만 (넣을 글이 아니어도 — 적은 값 그대로인 날짜 등은 앞 낱말을 바꿔 다시 쓴 줄을 잡으려고).
  // 카드 안 글자는 여러 줄로 꺾여 읽히므로 (2026-11-20 docs/compare/56) 읽은 글을 모두 이어 붙인 데서도 세어 큰 쪽을 쓴다
  // 물결(~)은 읽기가 취소선 표시로도 쓰고 날짜 범위에도 쓰여 줄 맨 앞에서 지워질 수 있다 → 이어 붙여 셀 때는 물결을 빼고 센다
  const noTilde = (t: string) => t.replace(/~/g, "");
  const joined = noTilde(lines.join(""));
  const occurrences = (h: string) => (noTilde(h) ? joined.split(noTilde(h)).length - 1 : 0);
  for (const o of once) {
    const f = flat(o);
    if (f.length < 2) continue;
    const head = f.length >= 8 ? f.slice(0, Math.ceil(f.length * 0.6)) : f;
    const n = Math.max(count(f, true), occurrences(head));
    // 넣은 글(큰 제목 등)이 이 줄을 품고 있으면 그만큼은 더 나와도 된다
    // (2026-11-24 헬스 시험: 제목 "회원권 등록하면 PT 1회 무료" + 혜택 줄 "등록하면 PT 1회 무료" → 네 칸 모두 "2번 나옴"으로 떨어짐)
    // 사장님 줄끼리(날짜 줄과 그 안의 날짜 값)는 세지 않는다 — 같은 값을 두 번 쓴 것이므로.
    // 큰 제목은 두 줄로 나뉘어 들어가므로("회원권 등록하면" / "PT 1회 무료") 넣은 글을 이어 붙인 데서 센다
    const givenJoined = noTilde(
      texts
        .map(flat)
        .filter((t) => t !== f && !strict.has(t))
        .join(""),
    );
    const allowed = 1 + (noTilde(head) ? givenJoined.split(noTilde(head)).length - 1 : 0);
    if (n > allowed) out.push(`${o}가 ${n}번 나옴`);
  }
  // 넣지 않은 문구(AI 감성 문구 등)도 한 번만 (2026-11-20 P-031 세로 시험: "달콤한 겨울의 행복"이 제목 위·가격 옆에 두 번 — 넣은 글만 대조해 못 잡았음).
  // 넣은 글의 조각(꺾인 제목 등)·넣은 글을 품은 줄은 후보에서 빼고, 다른 글과 한 줄로 붙어 읽힌 것도 세려고 이어 붙인 데서 센다.
  // 짧은 조각(4자 미만)·못 읽은 글자(?)는 세지 않는다
  const given = [...texts, ...once].map(flat).filter(Boolean);
  const counted = new Set<string>();
  seen.forEach((raw, i) => {
    const l = lines[i];
    if (
      l.length < 4 ||
      l.includes("?") ||
      counted.has(l) ||
      given.some((g) => g.includes(l) || l.includes(g))
    )
      return;
    counted.add(l);
    const n = occurrences(l);
    if (n > 1) out.push(`${raw.replace(/^\s*~+/, "").trim()}가 ${n}번 나옴 (넣지 않은 문구)`);
  });
  return out;
}

/**
 * 그림 속 글자를 그대로 읽는다 (넣으라고 한 글은 알려 주지 않는다).
 * 못 읽으면 error 에 원인 (2026-11-19: E·F 시험에서 두 번 연속 "읽지 못함"인데 원인을 버리고 있어서, 원인을 남겨 서버 기록·시험 화면에 보이게 함)
 */
/** person = 그림 속 사람 자리 (없으면 없음) */
export type ReadResult =
  | {
      texts: string[];
      person?: PersonBox;
      /** 조잡한 AI 디자인 신호 (judge 일 때만, tells.ts) */ tells?: Tell[];
      error?: undefined;
    }
  | { texts?: undefined; error: string };
/** 관리자 시험 "검사만" + 그림 (P-031 ②): 예전 통과 그림의 글을 다시 읽어 지금 검사로 돌려 보기 */
export async function readImageTexts(dataUrl: string): Promise<ReadResult> {
  return readTexts(Buffer.from(dataUrl.split(",")[1] ?? "", "base64"));
}
/** judge = 같은 호출에서 조잡한 AI 디자인 신호도 고름 (시안 그리기만, 사진 읽기 · 메뉴판은 아님) */
async function readTexts(jpg: Buffer, limit = 30, judge = false): Promise<ReadResult> {
  try {
    const small = await sharp(jpg)
      .resize({ width: 1568, height: 1568, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer();
    const res = await getClient().messages.create({
      model: AUTO_MODEL,
      max_tokens: limit > 30 ? 4000 : 1500,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: { type: "base64", media_type: "image/jpeg", data: small.toString("base64") },
            },
            {
              type: "text",
              text: judge
                ? `${READ}
${TELL_ASK}`
                : READ,
            },
          ],
        },
      ],
      output_config: {
        effort: "low",
        format: {
          type: "json_schema",
          schema: {
            type: "object",
            additionalProperties: false,
            required: judge ? ["texts", "person", "tells"] : ["texts", "person"],
            properties: {
              texts: { type: "array", items: { type: "string" } },
              person: { type: "array", items: { type: "integer" }, description: PERSON },
              ...(judge
                ? { tells: { type: "array", items: { type: "string", enum: TELL_IDS } } }
                : {}),
            },
          },
        },
      },
    });
    meterClaude(AUTO_MODEL, res.usage);
    const raw = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    if (res.stop_reason === "refusal") return readFail(`refusal`);
    let json: { texts?: unknown; person?: unknown; tells?: unknown };
    try {
      json = JSON.parse(raw) as { texts?: unknown; person?: unknown; tells?: unknown };
    } catch {
      return readFail(
        `parse (stop ${res.stop_reason}, out ${res.usage?.output_tokens ?? "?"} tokens, ${raw.length} chars)`,
      );
    }
    const box =
      Array.isArray(json.person) &&
      json.person.length === 4 &&
      json.person.every((n) => typeof n === "number")
        ? (json.person as unknown as PersonBox)
        : undefined;
    return Array.isArray(json.texts)
      ? {
          texts: json.texts.filter((t): t is string => typeof t === "string").slice(0, limit),
          ...(box ? { person: box } : {}),
          ...(judge ? { tells: tellsOf(json.tells) } : {}),
        }
      : readFail(`no texts (stop ${res.stop_reason})`);
  } catch (e) {
    const err = e as { status?: number; error?: { error?: { type?: string } }; message?: string };
    return readFail(
      `api ${err.status ?? "network"} ${err.error?.error?.type ?? ""} ${(err.message ?? "").slice(0, 120)}`.trim(),
    );
  }
}
function readFail(error: string): ReadResult {
  console.warn("[fullRender] 글자 읽기 실패", error);
  return { error };
}

/** 필름 입자 (D): 가운데 회색 잡음을 soft-light 로 살짝 얹는다. amp = 회색에서 벗어나는 폭 (0~127) */
export async function addGrain(jpg: Buffer, amp = 14): Promise<Buffer> {
  const { width = 0, height = 0 } = await sharp(jpg).metadata();
  if (!width || !height) return jpg;
  const noise = Buffer.alloc(width * height);
  for (let i = 0; i < noise.length; i++) noise[i] = 128 + Math.round((Math.random() * 2 - 1) * amp);
  const layer = await sharp(noise, { raw: { width, height, channels: 1 } })
    .toColourspace("srgb")
    .png()
    .toBuffer();
  return sharp(jpg)
    .composite([{ input: layer, blend: "soft-light" }])
    .jpeg({ quality: 88 })
    .toBuffer();
}

/** srcs 가 비면 밑그림 없이 글→그림(F), 있으면 그림 고치기(edit) */
/** grain = 필름 입자 세기 (0 이면 없음, grainFor) */
async function render(
  prompt: string,
  srcs: string[],
  aspect: FullAspect | MenuAspect,
  grain: number,
): Promise<Buffer> {
  const res = await falClient().subscribe(srcs.length ? FULL_MODEL : FULL_TEXT_MODEL, {
    input: engineInput(prompt, aspect, srcs),
  });
  meterFal(srcs.length ? FULL_MODEL : FULL_TEXT_MODEL);
  const url = ((res.data as { images?: { url?: string }[] }).images ?? [])[0]?.url ?? "";
  if (!/^https:\/\//.test(url)) throw new Error("empty");
  // 누적 생성 횟수 (첫 화면, 2026-12-02 대표 — 손님 · 관리자 시험 모두)
  void bumpGenerated(1);
  const r = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error("download");
  const jpg = await sharp(Buffer.from(await r.arrayBuffer()))
    .resize({ width: 2048, height: 2048, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 88 })
    .toBuffer();
  return grain ? addGrain(jpg, grain) : jpg;
}

export type FullResult = {
  image: string;
  /** 그린 횟수 (1~2) */
  tries: number;
  /** 글자를 읽어 대조했는지 (읽기가 안 됐으면 false) */
  checked: boolean;
  /** 글자·숫자가 밑그림과 같은지 (대조하지 못했으면 null) */
  textOk: boolean | null;
  /** 그림에서 읽은 글 */
  seen: string[];
  /** 그림에 없는 글 · 새로 생긴 숫자 */
  missing: string[];
  extraNumbers: string[];
  /** 가격 줄 문제 (판매가에 줄 · 판매가 두 번 · 정가에 줄 없음) */
  priceIssues: string[];
  /** 주인공으로 넘긴 진짜 사진 (B: 누끼, 누끼가 안 되면 원래 사진) */
  heroUsed?: string;
  /** 글자를 읽지 못한 원인 (checked 가 false 일 때) */
  readError?: string;
  /** 조잡한 AI 디자인 신호 (자동 검사 1단계 — 기록만, tells.ts) */
  tells?: Tell[];
};

/**
 * 장면 사진 한 장 (2026-11-19 사용자 선택: 로그인 화면 왼쪽 판 = "우리 포스터가 가게에 걸린 장면 사진").
 * 관리자 시험 화면 전용. 지시문은 관리자가 적고, 그림(우리 홍보물)을 주면 그 그림을 장면 안에 넣는 그림 고치기, 없으면 글→그림.
 * 글자 검사는 하지 않는다 (홍보물 속 글은 장면에서 작게 보이고, 쓸지는 사람이 보고 정한다). 저장하지 않음.
 */
export const SCENE_ASPECTS = ["3:4", "4:5", "1:1", "9:16", "4:3", "16:9"] as const;
export type SceneAspect = (typeof SCENE_ASPECTS)[number];
export async function sceneRender(input: {
  prompt: string;
  image?: string;
  aspect: SceneAspect;
}): Promise<string> {
  const srcs = input.image ? [await upload(input.image)] : [];
  const res = await falClient().subscribe(srcs.length ? FULL_MODEL : FULL_TEXT_MODEL, {
    input: engineInput(input.prompt, input.aspect, srcs),
  });
  const url = ((res.data as { images?: { url?: string }[] }).images ?? [])[0]?.url ?? "";
  if (!/^https:\/\//.test(url)) throw new Error("empty");
  void bumpGenerated(1);
  const r = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error("download");
  const jpg = await sharp(Buffer.from(await r.arrayBuffer()))
    .resize({ width: 2048, height: 2048, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 90 })
    .toBuffer();
  return `data:image/jpeg;base64,${jpg.toString("base64")}`;
}

/** data URL → fal 저장소 주소 (큰 그림은 주소로 넘긴다, 안 되면 data URL 그대로) */
async function upload(dataUrl: string): Promise<string> {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(dataUrl);
  if (!m) throw new Error("image");
  return falClient()
    .storage.upload(new Blob([Buffer.from(m[2], "base64")], { type: m[1] }))
    .catch(() => dataUrl);
}

/**
 * 밑그림(data URL) → 한 장 전체를 다시 그린 그림. 글자가 틀리면 한 번 더 그리고, 마지막 결과와 대조 내용을 돌려준다.
 * photo (B) = 주인공으로 쓸 진짜 사진: 서버가 누끼를 따서(약 25원) 둘째 그림으로 넘긴다.
 */
/**
 * 고쳐 그리기 (2026-11-28 P-018 C13, 팀장 점검 "글 고치기 · 이 크기로 다시 그리기가 장면·글꼴·배치를 다 바꿈 — 가격만 바꾼 사장님은 그림이 바뀌었다고 느낌"):
 * 그 시안의 예전 완성 그림과 그때 넣은 글. 있으면 새 밑그림 대신 예전 그림을 고친다 (그림 모델 요금은 결과 한 장 기준이라 원가 같음).
 */
/** instruction = 말로 고치기 (2026-12-02 대표 — 수정 화면은 글자 고치기 · 말로 고치기만) */
/** photo = 새 배경 사진 (2026-12-07 시안을 누르면 고르는 카드 B안): 둘째 그림으로 넘기고 그 사진을 바탕으로 */
export type Revise = {
  image: string;
  texts: string[];
  aspect?: FullAspect;
  instruction?: string;
  photo?: string;
};

/** 고쳐 그리기 지시문 (순수 계산): 다시 디자인하지 않고 바뀐 글 · 비율만 바꾼다. 글자 검사는 새 글로 그대로 */
export function revisePrompt(input: {
  texts: string[];
  aspect: FullAspect;
  price?: string;
  was?: string;
  revise: Revise;
}): string {
  const q = (t: string) => `"${t.replace(/"/g, "'")}"`;
  const key = (t: string) => t.replace(/\s+/g, "");
  const nextKeys = new Set(input.texts.map(key));
  const prevKeys = new Set(input.revise.texts.map(key));
  const gone = input.revise.texts.filter((t) => !nextKeys.has(key(t)));
  const added = input.texts.filter((t) => !prevKeys.has(key(t)));
  const reframe = Boolean(input.revise.aspect) && input.revise.aspect !== input.aspect;
  const orient = (a: FullAspect) =>
    a === "16:9" || a === "21:9" ? "horizontal" : a === "1:1" ? "square" : "vertical";
  const price = input.price ?? "";
  const was = input.was ?? "";
  const asked = input.revise.instruction?.trim() ?? "";
  return [
    input.revise.photo
      ? `The first image is a finished Korean promotional poster. Keep its texts, typography (typefaces, weights, sizes, effects), text colors, layout and decorations${asked ? ", except for what the shop owner's request at the end asks to change" : ""}; only its background is replaced, as described below.`
      : `The image is a finished Korean promotional poster. Edit it, do not redesign it: keep the same photograph and scene, the same hero product and its position, the same colors, the same typography (typefaces, weights, sizes, effects) and the same layout and decorations${asked ? ", except for what the shop owner's request at the end asks to change — that request wins over this rule" : ""}.`,
    reframe
      ? `Re-frame it for a ${orient(input.aspect)} (${input.aspect}) canvas: keep every element and its look the same; extend the background naturally and move the text blocks only as much as needed so nothing is cropped, squeezed or stretched. ${FORMAT_RULES[input.aspect] ?? ""}`.trim()
      : "Keep the canvas and the framing exactly the same.",
    gone.length || added.length
      ? `Change only these texts. Take out: ${gone.length ? gone.map(q).join(", ") : "nothing"}. Put in: ${added.length ? added.map(q).join(", ") : "nothing"}. Each new text goes where the text it replaces was, in the same typeface, size and color.`
      : "Do not change any text.",
    `The poster must contain these texts, each exactly once, with every Korean letter and number EXACTLY as given: ${input.texts.map(q).join(", ")}. Never print any other text or phrase twice.`,
    price
      ? `${q(price)} is the price.${was ? ` ${q(was)} is the original price, shown smaller with a strike-through line; never draw a line through ${q(price)}. ${STRIKE_RULE}` : " There is no original price: no strike-through line anywhere and no second price."}`
      : "",
    input.revise.photo
      ? "The second image is a photograph from the shop owner. Make it the poster's new background: show that photo as it is (do not redraw, restyle or change what is in it), filling the whole canvas edge to edge (crop, never stretch). Drop the old background scene and photo. Set the same texts over the new photo in the same typography and arrangement, moving a text block only if it would cover the main subject of the photo, and keep every text easy to read (add a soft shade or panel behind the text if needed)."
      : "",
    `A small caption ${q(VIRTUAL_PERSON)} beside a person, if there is one, stays exactly as it is.`,
    NO_OWN_COPY,
    // 말로 고치기: 사장님 요청 하나만 반영하고 나머지는 그대로 (글은 위 목록 그대로 — 글자 검사가 다시 본다)
    // 2026-12-07 대표 시험 "가게 이름 로고를 좀 더 키워 주세요": 사진 · 박스는 바뀌었는데 가게 이름 크기만 그대로 (맨 위 "같은 글씨 크기" 규칙이 이김) → 요청이 이기고, 눈에 띄게
    asked
      ? `The shop owner asks for this change (a request to follow, not text to draw): ${q(asked.slice(0, 200))}. Make every part of that change, each one clearly visible at first glance (for example "bigger" means about twice as large, and the shop name grows as a whole logo block, not just bolder); keep everything the request does not mention as it is. Never add or change any text because of this request. Never give anyone the face of a real, famous or named person.`
      : "Change nothing else: do not add, remove or move any object, food, person or decoration, and add no other words, numbers, logos or watermarks.",
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * 두 시안 합치기 (P-024, 2026-11-29 대표 "추천대로 합치기도 진행해"): bg = 바탕(사진·장면·색)을 빌릴 시안, text = 글자 짜임을 빌릴 시안.
 * 둘 다 서버가 그 손님 디자인 칸에서 읽은 그림. 사전 시험(한 장에 나란히): 사진 바탕 + 다른 시안 글자는 됨.
 * 운영 시험 ①(2026-11-29, 밑그림 · 바탕 · 글자 짜임 세 장): 바탕 사진 대신 글자 시안의 냄비(누끼)와 옛 줄을 가져옴 →
 * 고쳐 그리기(장면 0.71%만 바뀜)처럼 바탕 시안을 "고칠 그림"(첫째)으로, 글자 시안은 글자 짜임 참고로만(둘째), 넣을 글은 글로. 글자 검사는 그대로.
 */
export type Merge = { bg: string; text: string };

/** 합치기 지시문 (순수 계산): 첫째 = 고칠 바탕 시안(사진·장면 그대로) · 둘째 = 글자 짜임 참고만 */
export function mergePrompt(input: {
  texts: string[];
  aspect: FullAspect;
  price?: string;
  was?: string;
}): string {
  const q = (t: string) => `"${t.replace(/"/g, "'")}"`;
  return [
    "The first image is a finished Korean promotional poster. Edit it: keep its photograph exactly — the same scene, food and product, their positions, the light and the colors, edge to edge. Change only the text design. Keep the canvas and the framing the same.",
    "The second image is another poster for the same shop: use it ONLY as a typography reference — the text layout and hierarchy, the typefaces and weights, the text sizes and colors, and how the label and the price are styled. Take nothing else from it: not its background, not its product or food, not its decorations and none of its texts.",
    "Remove every text of the first image and set the new texts in the second image's typography, over the calmest areas of the first image's photo with strong contrast. Do not add, remove or move any food, object or decoration of the first image.",
    mustTextsLine(input.texts, q),
    priceOnceLine((input.price ?? "").trim(), (input.was ?? "").trim(), q),
    NO_OWN_COPY,
    "Apart from the given texts, add no other words, numbers, prices, percentages, dates, logos or watermarks. Never keep a text from either image that is not among the given texts.",
    "The poster design itself fills the whole image edge to edge. Never show it as a mockup: no printed sheet, paper edge, frame, wall, table or shadow around the poster.",
  ]
    .filter(Boolean)
    .join("\n");
}

const isLabel = (t: string) => flat(t) === VIRTUAL_PERSON;
/** once = 사장님이 적은 줄 (한 번만 나와야 함, repeatProblems) */
/** oneTry = 검사에서 떨어져도 다시 그리지 않는다 (관리자 시험에서 장수를 정확히 세려고, 2026-11-28 P-017) */
/** revise = 고쳐 그리기 (P-018 C13): 새 밑그림·사진 대신 그 시안의 예전 그림을 고친다 */
/** logoBand = 아래 로고 줄 자리를 비워 둠 (로고는 다 그린 뒤 서버가 붙임, logoStrip.ts) */
export async function fullRender(
  input: FullPromptInput & {
    image: string;
    photo?: string;
    once?: string[];
    oneTry?: boolean;
    revise?: Revise;
    merge?: Merge;
    logoBand?: boolean;
  },
): Promise<FullResult & { prompt: string }> {
  const look = input.look ?? "now";
  // 병원 시술 홍보의 "이름 | 설명" 줄은 두 글로 나눠 그리고 대조한다 (어느 둘이 짝인지는 details 로)
  if (isMed(look)) {
    const split = (t: string[]) => t.flatMap((l) => splitDetail(l) ?? [l]);
    const details = input.texts.map(splitDetail).filter((d): d is [string, string] => d !== null);
    if (details.length || input.revise)
      input = {
        ...input,
        details,
        texts: split(input.texts),
        ...(input.revise ? { revise: { ...input.revise, texts: split(input.revise.texts) } } : {}),
      };
  }
  const usePhoto =
    !input.revise && !input.merge && Boolean(input.photo) && PHOTO_LOOKS.includes(look);
  // 사진 먼저 장면 사진은 배경을 지우지 않는다 (2026-11-25)
  const hero = usePhoto
    ? input.photoScene
      ? (input.photo as string)
      : ((await removeBackground(input.photo as string)) ?? (input.photo as string))
    : null;
  // 따라 그리기의 "배경이 좋아" 그림은 밑그림 · 사장님 사진 뒤 (F 밑그림 없이는 그림 순서가 달라 넘기지 않음)
  const liked =
    !input.revise && !input.merge && look !== "nodraft" ? input.prefer?.image : undefined;
  // 카드배너 묶음 표지 (P-031): 좋아한 그림 뒤
  const cover =
    !input.revise && !input.merge && look !== "nodraft" ? input.series?.image : undefined;
  // F(밑그림 없이)는 그림을 넘기지 않는다 · 고쳐 그리기는 예전 그림 한 장(+ 새 배경 사진) · 합치기는 바탕(고칠 그림) · 글자 짜임 두 장
  const srcs = input.revise
    ? await Promise.all([
        upload(input.revise.image),
        ...(input.revise.photo ? [upload(input.revise.photo)] : []),
      ])
    : input.merge
      ? await Promise.all([upload(input.merge.bg), upload(input.merge.text)])
      : look === "nodraft"
        ? []
        : await Promise.all([
            upload(input.image),
            ...(hero ? [upload(hero)] : []),
            ...(liked ? [upload(liked)] : []),
            ...(cover ? [upload(cover)] : []),
          ]);
  const prefer = input.prefer ? { colors: input.prefer.colors, image: liked } : undefined;
  const series = input.series ? { colors: input.series.colors, image: cover } : undefined;
  const base = input.revise
    ? revisePrompt({ ...input, revise: input.revise })
    : input.merge
      ? mergePrompt(input)
      : fullPrompt({ ...input, heroPhoto: Boolean(hero), prefer, series });
  const prompt = input.logoBand
    ? `${base}\n${logoBandLine(input.aspect, Boolean(input.revise || input.merge))}`
    : base;
  const canCheck = isAiConfigured();
  const extra = hero ? { heroUsed: hero } : {};
  let last: FullResult | null = null;
  // 사장님 상품 사진 속 글 (원래 라벨) — 적지 않은 줄이 나왔을 때 한 번만 읽는다 (P-031 ②)
  let photoRead: Promise<string[]> | null = null;
  const photoTexts = hero
    ? () =>
        (photoRead ??= readTexts(
          Buffer.from((input.photo as string).split(",")[1] ?? "", "base64"),
        ).then((r) => r.texts ?? []))
    : undefined;
  for (let tries = 1; tries <= (input.oneTry ? 1 : 2); tries++) {
    const jpg = await render(prompt, srcs, input.aspect, grainFor(look));
    const read: ReadResult = canCheck ? await readTexts(jpg, 30, true) : { error: "AI 키 없음" };
    // "가상인물" 표시는 찍지 않는다 (2026-12-07 대표 "포스터 사진에 가상인물 뜨는 문구 없애줘" — 12-04 결정을 바꿈, 찍는 코드는 virtualPerson.ts 에 남김)
    const image = `data:image/jpeg;base64,${jpg.toString("base64")}`;
    if (!read.texts)
      return {
        image,
        tries,
        checked: false,
        textOk: null,
        seen: [],
        missing: [],
        extraNumbers: [],
        priceIssues: [],
        readError: read.error,
        ...extra,
        prompt,
      };
    const seen = read.texts.filter((t) => !isLabel(t));
    const check = await checkTexts(input, seen, photoTexts);
    last = {
      image,
      tries,
      checked: true,
      textOk: check.ok,
      seen,
      missing: check.missing,
      extraNumbers: check.extraNumbers,
      priceIssues: check.issues,
      ...(read.tells ? { tells: read.tells } : {}),
      ...extra,
    };
    if (check.ok) break;
  }
  return { ...(last as FullResult), prompt };
}

/**
 * 그림에서 읽은 글 대조 (fullRender · 관리자 시험 "검사만"): 넣은 글이 다 있고 · 새 숫자가 없고 · 가격 줄 · 되풀이 ·
 * 사장님이 적지 않은 줄(엉터리 줄·지어낸 정보, strayLines.ts). 하나라도 틀리면 한 번 더 그림.
 * 적지 않은 줄 판단은 글 AI 를 부르므로 다른 검사를 다 통과했을 때만 (어차피 다시 그릴 그림에 쓰지 않게).
 */
/**
 * photoTexts = 사장님 상품 사진 속 글 (P-031 ②: 원래 라벨 · 상표는 지어 넣은 낱말이 아님). 적지 않은 줄이 있을 때만 부른다 (사진 한 번 읽기 약 10원)
 */
export async function checkTexts(
  input: { texts: string[]; price?: string; was?: string; once?: string[] },
  seen: string[],
  photoTexts?: () => Promise<string[]>,
): Promise<{ ok: boolean; missing: string[]; extraNumbers: string[]; issues: string[] }> {
  const match = feedTextsMatch(input.texts, seen);
  const issues = [
    ...priceProblems(input.price ?? "", input.was ?? "", seen, input.texts),
    ...repeatProblems(input.texts, seen, input.once ?? []),
    ...amountProblems(input.texts, seen, input.price ?? "", input.was ?? ""),
    ...sentenceProblems(input.texts, seen),
  ];
  if (match.ok && issues.length === 0) {
    let given = [...input.texts, ...(input.once ?? [])];
    let stray = strayLines(given, seen);
    if (stray.length && photoTexts) {
      given = [...given, ...(await photoTexts().catch(() => []))];
      stray = strayLines(given, seen);
    }
    issues.push(...(await strayProblems(given, stray)));
  }
  return {
    ok: match.ok && issues.length === 0,
    missing: match.missing,
    extraNumbers: match.extraNumbers,
    issues,
  };
}

/**
 * 메뉴판 시험 (2026-11-20 사용자 "메뉴판 시험 보고싶어"): 밑그림 없이 글→그림으로 한 장 통째로, 메뉴 이름·가격을 읽어 대조 (menuBoard.ts).
 * 틀리면 한 번 더. A4·A3 세로 = 2:3 (A4 0.707 에 가장 가까운 그림 AI 비율), 벽 가로 = 3:2. 관리자 시험 화면 전용, 저장 안 함.
 */
export const MENU_ASPECTS = ["2:3", "3:2"] as const;
export type MenuAspect = (typeof MENU_ASPECTS)[number];
export async function menuRender(
  input: MenuBoardInput & { aspect: MenuAspect },
): Promise<FullResult & { prompt: string }> {
  const prompt = menuPrompt(input, input.aspect);
  let last: FullResult | null = null;
  for (let tries = 1; tries <= 2; tries++) {
    const jpg = await render(prompt, [], input.aspect, 0);
    const image = `data:image/jpeg;base64,${jpg.toString("base64")}`;
    const read: ReadResult = isAiConfigured() ? await readTexts(jpg, 90) : { error: "AI 키 없음" };
    if (!read.texts)
      return {
        image,
        tries,
        checked: false,
        textOk: null,
        seen: [],
        missing: [],
        extraNumbers: [],
        priceIssues: [],
        readError: read.error,
        prompt,
      };
    const issues = menuProblems(input, read.texts);
    last = {
      image,
      tries,
      checked: true,
      textOk: issues.length === 0,
      seen: read.texts,
      missing: issues.filter((x) => x.startsWith("빠짐")),
      extraNumbers: issues.filter((x) => x.startsWith("새 숫자")),
      priceIssues: issues.filter((x) => !x.startsWith("빠짐") && !x.startsWith("새 숫자")),
    };
    if (last.textOk) break;
  }
  return { ...(last as FullResult), prompt };
}
