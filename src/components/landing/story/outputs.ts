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
  // 첫 화면 예시 띠(lib/showcase/defaults.ts)에 없는 그림으로 골랐다.
  cafeCover: { src: "/create/looks/cafe/studio.webp", w: 504, h: 672, alt: "달빛 카페 겨울 한정 유자 에이드 5,500원 포스터, 큰 YUZU 글자 앞에 유자 에이드 잔과 유자" },
  // 회전목마 나머지 두 장 (2026-11-20 사용자 "나머지 두 장도 최신 걸로", 예전 = 라온 에스테틱 분홍·먹색 포스터 soft·premium). 띠에 없는 그림
  nailDuotone: { src: "/create/looks/nail/duotone.webp", w: 504, h: 672, alt: "하루 네일 겨울 시즌 아트 자석 젤 네일 45,000원 포스터, 와인색 두 톤 사진의 손" },
  skinBlock: { src: "/create/looks/skin/block.webp", w: 504, h: 672, alt: "결 피부관리실 12월 한정 수분 진정 관리 49,000원 포스터, 초록 바탕 아치 위로 튀어나온 크림과 앰플" },
} satisfies Record<string, Output>;
