import type { ShowcaseCard } from "./store";

/**
 * 첫 화면 예시 띠의 기본 그림 (2026-11-17 사용자 지시: "3D 로 작업한 것 말고 맨 처음에 작업했던 리스트를").
 * 스타일 예시로 만들어 둔 완성 배너 9장 (public/styles, 가게 이름·전화번호는 지어낸 예시).
 * 관리자가 /admin/showcase 에서 올린 예시가 하나라도 있으면 그쪽만 흐르고, 없으면 이 9장이 흐른다.
 */
const card = (file: string, label: string, industry: string, w: number, h: number): ShowcaseCard => ({ id: `default-${file}`, imageUrl: `/styles/${file}.jpg`, label, industry, w, h });

export const DEFAULT_SHOWCASE: ShowcaseCard[] = [
  card("trend_event", "포스터", "피부·에스테틱", 540, 764),
  card("trend_retro", "포스터", "음식점", 540, 764),
  card("shop", "X배너", "피부·에스테틱", 300, 900),
  card("trend_clean", "포스터", "피부·에스테틱", 540, 764),
  card("trend_premium", "포스터", "피부·에스테틱", 540, 764),
  card("trend_soft", "포스터", "피부·에스테틱", 540, 764),
  card("trend_pop", "포스터", "피부·에스테틱", 540, 764),
  card("trend_clinic", "포스터", "피부·에스테틱", 540, 764),
  card("trend_sport", "포스터", "피부·에스테틱", 540, 764),
];
