/**
 * 새 첫 화면(2026-11-17, Trek 구성을 밝게)에 쓰는 결과물 그림. 전부 우리가 만든 스타일 예시(public/styles)이고,
 * 가게 이름·전화번호는 지어낸 예시다. (챕터 01~03 은 2026-11-17 사용자 지시로 뺐다: "1.적기 이런 식으로 구성된 거 다 빼")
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
  // 전체 렌더(콜라주) 예시 (2026-11-17 사용자 지시 "맨 위 결과물 사진 3장 있는 곳에는 한 장만 골라서 넣어 줘")
  cafeCollage: { src: "/examples/collage-cafe.jpg", w: 560, h: 700, alt: "오후 세시 카페 겨울 시즌 메뉴 생딸기 라떼 6,500원 SNS 배너, 딸기 라떼 컵을 흰 테두리로 오려 붙인 콜라주" },
} satisfies Record<string, Output>;
