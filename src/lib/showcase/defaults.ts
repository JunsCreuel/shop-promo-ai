import type { ShowcaseCard } from "./store";

/**
 * 첫 화면 예시 띠의 기본 그림.
 * 2026-11-20 사용자 지시 "띠에 올라온 사진을 최신 걸로, 지금 건 이전 결과물이라 너무 별로": 주문서 디자인 칸의 업종별 예시 그림
 * (public/create/looks/{업종}/{디자인}.webp — 지금 손님 엔진으로 그린 것, 가게 이름·숫자는 지어낸 것) 중 12장.
 * 고른 기준: 업종과 디자인이 고루 섞이게, 이웃한 카드끼리 디자인이 겹치지 않게, 병원은 업종군 기법을 따로 만드는 중이라(P-029) 뺌.
 * 예전 기본 그림(콜라주 public/examples/collage-*.jpg)은 이제 첫 화면에서 쓰지 않는다 (회전목마 앞 장도 2026-11-20 매거진 커버로 바꿈).
 * 관리자가 /admin/showcase 에서 올린 예시가 하나라도 있으면 그쪽만 흐르고, 없으면 이 그림들이 흐른다.
 */
const card = (industryId: string, look: string, industry: string): ShowcaseCard => ({
  id: `default-${industryId}-${look}`,
  imageUrl: `/create/looks/${industryId}/${look}.webp`,
  label: "포스터",
  industry,
  w: 504,
  h: 672,
});

export const DEFAULT_SHOWCASE: ShowcaseCard[] = [
  card("food", "studio", "음식점"),
  card("skin", "duotone", "피부·에스테틱"),
  card("cafe", "retro", "카페·디저트·베이커리"),
  card("hair", "block", "헤어"),
  card("store", "sticker", "꽃집·옷가게·소품"),
  card("nail", "studio", "네일·속눈썹·왁싱"),
  card("fitness", "retro", "헬스·필라테스·요가"),
  card("academy", "block", "학원·교육"),
  card("food", "sticker", "음식점"),
  card("hair", "studio", "헤어"),
  card("cafe", "duotone", "카페·디저트·베이커리"),
  card("nail", "block", "네일·속눈썹·왁싱"),
];
