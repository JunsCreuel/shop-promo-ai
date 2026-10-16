/**
 * 가게 정보 입력 칸의 글자 수·개수 제한 (화면과 서버가 같은 값을 쓴다).
 *
 * engine-prompts.md "입력 길이 제한: 소개, 메뉴 설명 ... 칸마다 최대 길이를 둔다(값은 정하기)."
 * → 아래 값은 첫 버전의 제안 값이다. 바꾸고 싶으면 여기 한 곳만 고치면 된다.
 * (글자 수는 자바스크립트 문자열 길이 기준. 한글 한 글자 = 1)
 */
export const SHOP_TEXT_LIMITS = {
  name: 40,
  tagline: 40,
  category: 20,
  intro: 600,
  strength: 60,
  address: 120,
  regionPart: 20, // 시·구·동·역·출구
  landmark: 60,
  searchName: 20,
  phone: 20,
  hoursText: 200,
  hoursSummary: 60,
  parking: 100,
  menuName: 40,
  menuDescription: 300,
  eventTitle: 40,
  eventBenefit: 60,
  eventConditions: 200,
  eventTarget: 40,
  photoNote: 60,
  url: 500,
  instagramHandle: 30,
  mood: 20,
  avoidWord: 20,
  firstVisitFact: 60,
  ownerMemo: 2000,
} as const;

/** 목록(배열) 칸의 최대 개수 */
export const SHOP_LIST_LIMITS = {
  strengths: 6,
  searchNames: 5,
  menus: 50,
  events: 20,
  linkedMenus: 10,
  avoidWords: 20,
} as const;

/** 가격(원)과 소요 시간(분)의 범위 */
export const PRICE_MAX_WON = 10_000_000;
export const DURATION_MAX_MIN = 600;

/**
 * 사진 제한.
 * - 장 수: 페이지·배너에 쓰기에 충분한 수 (정하기 — 바꿔도 됨)
 * - 크기: 화면이 올리기 전에 줄여서 보내므로 보통 1MB 안쪽이다. 줄이기에 실패한 원본도 받을 수 있게 넉넉히 둔다.
 */
export const PHOTO_MAX_COUNT = 20;
export const PHOTO_MAX_BYTES = 10 * 1024 * 1024;
/** 사진 올리기 요청 전체(파일 + 칸 몇 개) 최대 크기 */
export const PHOTO_REQUEST_MAX_BYTES = PHOTO_MAX_BYTES + 64 * 1024;
/** 화면에서 줄일 때 긴 변 최대 픽셀 */
export const PHOTO_RESIZE_MAX_EDGE = 2000;
