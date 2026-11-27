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
  // 맨 앞 장 = 지금 손님 엔진의 매거진 커버 예시 (2026-11-20 사용자 "회전목마 앞장도 최신 걸로", 예전 = 콜라주 생딸기 라떼 /examples/collage-cafe.jpg).
  // 상황별 예시(components/landing/situationExamples.ts)와 겹치지 않는 그림.
  cafeCover: { src: "/create/looks/cafe/studio.webp", w: 504, h: 672, alt: "달빛 카페 겨울 한정 유자 에이드 5,500원 포스터, 큰 YUZU 글자 앞에 유자 에이드 잔과 유자" },
  // 회전목마 나머지 두 장 = 지금 열린 업종 (2026-11-25 컨설팅: 예전 네일·피부 두 장은 주문서에서 고를 수 없는 업종이었음)
  // 음식점 = 스티커 배지 치즈 떡볶이 (2026-11-27 카피·디자인 기준집 P-014: 예전 삼겹살 풀 사진의 "신선함이 살아있는, 완벽한 한 끼"는 어느 음식에도 통하는 칭찬 줄이라 삭제 판정 —
  // 그림 속 글이라 이미 있는 예시로 바꿔 끼움. 이 장은 메뉴명 · 6,000원 · 2인분이 함께 읽힘)
  foodSticker: { src: "/create/looks/food/sticker.webp", w: 504, h: 672, alt: "골목 분식 치즈 떡볶이 6,000원 포스터, 2인분 모짜렐라 치즈 떡볶이와 새로 나왔어요 배지" },
  fitnessList: { src: "/create/looks/fitness/promolist.webp", w: 504, h: 672, alt: "단단 피트니스 새해 회원권 할인 포스터, 3개월 159,000원부터 회원권 가격 줄과 바벨을 든 모델" },
} satisfies Record<string, Output>;
