/**
 * 새 첫 화면(2026-11-17, Trek 구성을 밝게)에 쓰는 결과물 그림. 전부 우리가 만든 스타일 예시(public/styles)이고,
 * 가게 이름·전화번호는 지어낸 예시다. 같은 가게(라온 에스테틱 · 가을 피부 수분 충전)가 첫 화면부터 챕터 끝까지 따라간다.
 * 더 좋은 결과물이 생기면 여기 그림만 바꾼다.
 */

export type Output = { src: string; w: number; h: number; alt: string };

const poster = (file: string, alt: string): Output => ({ src: `/styles/${file}.jpg`, w: 540, h: 764, alt });

export const OUT = {
  clean: poster("trend_clean", "라온 에스테틱 가을 피부 수분 충전 포스터, 흰 바탕에 주황 제목"),
  soft: poster("trend_soft", "라온 에스테틱 가을 피부 수분 충전 포스터, 분홍 바탕"),
  premium: poster("trend_premium", "라온 에스테틱 가을 피부 수분 충전 포스터, 먹색 바탕에 금색 명조"),
  pop: poster("trend_pop", "라온 에스테틱 가을 피부 수분 충전 포스터, 검정 바탕에 빨간 제목"),
  sport: poster("trend_sport", "라온 에스테틱 가을 피부 수분 충전 포스터, 파란 바탕"),
  clinic: poster("trend_clinic", "라온 에스테틱 가을 피부 수분 충전 포스터, 하늘색 바탕"),
  wellness: { src: "/styles/shop.jpg", w: 300, h: 900, alt: "예뻐졌다 웰니스 스튜디오 가을 보습 관리 X배너" },
} satisfies Record<string, Output>;

/** 챕터 01 "적기"에서 고르는 예시 문장. 고르면 오른쪽 결과물이 바뀌고, 그 문장을 들고 주문서로 간다 */
export const SAMPLES = [
  { id: "raon", label: "피부관리실", text: "라온 에스테틱, 가을 피부 수분 충전 이벤트. 첫 방문 20% 할인, 11월 한 달", size: "포스터", spec: "A2 · 420×594mm", out: OUT.clean },
  { id: "wellness", label: "웰니스", text: "예뻐졌다 웰니스 스튜디오, 가을 보습 관리 90분. 첫 방문 50% 이벤트", size: "X배너", spec: "600×1800mm", out: OUT.wellness },
] as const;

/** 챕터 03 실제 크기 (banner-editor/templates.ts BANNER_SIZES 와 같은 값) */
export const PRINT_SIZES = [
  { name: "X배너", spec: "600×1800mm" },
  { name: "현수막", spec: "3000×900mm · 5000×900mm" },
  { name: "포스터", spec: "A2 · A3" },
  { name: "전단 · 안내문", spec: "A4 210×297mm" },
  { name: "SNS · 카드뉴스", spec: "1:1 · 4:5" },
] as const;
