import type { ShowcaseCard } from "./store";

/**
 * 첫 화면 예시 띠의 기본 그림.
 * 2026-11-17 사용자 지시 "띠에는 이 사진들로 대신해 줘": 관리자 시험 화면에서 전체 렌더(콜라주)로 뽑은 업종 예시
 * (public/examples/collage-*.jpg, 가게 이름·숫자는 지어낸 것, 입력은 components/admin/fullPresets.ts 업종 예시).
 * 가격 줄이 틀린 2장(영어학원 = 판매가에 줄, 꽃집 = 같은 가격 두 번)은 넣지 않았다.
 * 예전 기본 그림(스타일 예시 포스터 public/styles)은 여기서 뺐다.
 * 관리자가 /admin/showcase 에서 올린 예시가 하나라도 있으면 그쪽만 흐르고, 없으면 이 그림들이 흐른다.
 */
const card = (file: string, industry: string, w: number, h: number): ShowcaseCard => ({ id: `default-${file}`, imageUrl: `/examples/${file}.jpg`, label: "SNS 배너", industry, w, h });

export const DEFAULT_SHOWCASE: ShowcaseCard[] = [
  card("collage-cafe", "카페·디저트·베이커리", 560, 700),
  card("collage-chicken", "음식점", 610, 610),
  card("collage-nail", "네일·속눈썹·왁싱", 488, 610),
  card("collage-hair", "헤어", 610, 610),
  card("collage-pilates", "헬스·필라테스·요가", 488, 610),
  card("collage-pet", "반려동물 미용", 610, 610),
];
