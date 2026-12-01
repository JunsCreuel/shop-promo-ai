import "server-only";
import { CARD_LOOKS } from "@/components/admin/fullDraft";

/**
 * 인스타 카드배너(예전 이름 카드뉴스) 새 엔진 짜임 (P-030 2단계, 2026-12-01 대표 레퍼런스 세트 카드뉴스 203장 — "학습을 통해서 기능 구현").
 * 한 장씩 통째로 그리고 글자 검사를 거친다 (예전 카드뉴스는 화면 코드가 테마로 그림 — card-news/composeCard.ts).
 * 근거 = docs/design/cardnews-refs/README.md (표지 88 · 이벤트 62 · 홍보 43 · 동네 가게 61장 분포), 짜임만 옮김.
 * 지금은 관리자 시험 화면에서만 (CARDS_OPEN 은 그대로 닫힘, 손님에게 여는 것은 대표 확인 뒤).
 * 서버에만 둔다 (지시문은 손님 화면 코드에 나가지 않음).
 */
export type CardLook = (typeof CARD_LOOKS)[number];
type Q = (t: string) => string;

export function isCardLook(look: string | undefined): look is CardLook {
  return (CARD_LOOKS as readonly string[]).includes(look ?? "");
}

const REAL =
  "Every product, dish or drink is real photography (true-to-life materials and textures, natural light), never a 3D render, a toy-like model or an illustration.";

const DESIGNS: Record<CardLook, (texts: string[], q: Q) => string[]> = {
  /** C1 표지 (표지 88장 중 52 · 풀사진 63 · 왼쪽 아래 45 · 흰 굵은 고딕 53): 사진 꽉 + 아래 35~40% 어둡게 + 왼쪽 아래 흰 제목 2줄 */
  cncover: () => [
    "Technique: Instagram card-news cover page.",
    "One real photograph fills the whole card edge to edge (the product, the dish or the scene the texts are about), sharp and well lit; only the lower 35-40% darkens gently into a soft dark gradient so white text reads.",
    "The headline at the bottom-left in a white extra-bold Korean gothic, large, two lines at most; the label text just above it, small, inside one small solid box (black or white) as a kicker; any other short line small under the headline, in white.",
    "The store name small at the top-right, once. No other boxes, stickers, badges or decorations.",
  ],
  /** C2 단색 + 상품 (홍보 43장 중 25 · 동네 가게 16): 단색 하나 + 누끼 1~3개 + 위 가운데 머리글 + 제목 */
  cnproduct: () => [
    "Technique: Instagram new-product card.",
    "One solid soft background color across the whole card (a tint that suits the product, with a gentle light falloff), no scenery, table or room.",
    "The product (one to three items of it) as real photography cut-outs, large in the lower 55-60% of the card, standing on the surface with soft natural shadows.",
    "Top center: the label text small as a kicker, then the headline large in an extra-bold Korean gothic, centered, two lines at most; the other short lines small under it. The store name small at the bottom center, once.",
  ],
  /** C5 혜택 정리 (이벤트 62장 중 21 · 동네 가게 15): 제목 아래 구분선 · 흰 둥근 카드에 혜택 2~3개 세로로, 정가 줄 → 큰 판매가 */
  cnbenefit: () => [
    "Technique: Instagram event-benefit card.",
    "Background: one solid color, or a real photograph of the product softened under a semi-transparent layer of that color.",
    "Top center: the label text small, then the headline large and bold. Under it one thin divider line, then each remaining benefit or info line on its own white rounded card, stacked vertically (two or three cards of the same width, centered, evenly spaced); inside each card the amount or the key word is bolder than the rest of the line.",
    "The store name small at the bottom center, once.",
  ],
  /** C6 안쪽 장 (번호 소제목 + 본문 + 팁 · 요약 목록): 2장째부터 — 밝은 바탕 · 왼쪽 정렬 목록 */
  cninner: () => [
    "Technique: Instagram card-news inner page (a page after the cover).",
    "Background: plain warm white or ivory (or one very soft tint), or a real photograph across the top 40% of the card with the rest plain.",
    "Left-aligned with a generous margin: the label text small as a section tag (use a number only if it is in the given text), then the headline as the page title in a bold Korean gothic, then each remaining line on its own short row with a small simple dot or check marker, generous line spacing. The store name small at the bottom-right, once.",
  ],
};

/** 레퍼런스 세트 카드뉴스 "만들지 말 것"(X 17장: 광택 3D 리본 · 입체 풍선 글자 · 릴스 자막형 외곽선 · 캐릭터 · 아치 사진 마스크 · 전후 비교 · 카메라 화면) */
const CARD_NEVER =
  "Never: glossy or clay-like 3D objects or 3D balloon letters, subtitle-style outlined letters, characters or mascots, arch-shaped photo masks, before-and-after comparisons, or camera or app screen elements.";
const CARD_COMMON =
  "Like a real Korean Instagram card-news page by a brand's content designer: one clear focus, generous margins (at least 7% of the width on every side), few words, two colors plus the photograph. Keep every text well inside the edges. Never break a Korean word across two lines. Products, packages and labels carry no readable words, store names or brand names. Every number in these instructions (percentages, sizes) is a measurement for you, never text.";

export function cardDesign(look: CardLook, texts: string[], q: Q): string[] {
  return [...DESIGNS[look](texts, q), REAL, CARD_COMMON, CARD_NEVER];
}
