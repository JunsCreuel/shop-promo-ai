/**
 * 서버 코드 검사의 단어 목록 (engine-prompts.md "서버 코드 검사 목록").
 *
 * ⚠️ P0 의 "쓰지 않는 말"·의료 기기 이름·가격 수준 표현과 이 목록(BANNED_CLAIMS)은 같이 고친다.
 *    P0 글은 문서에서 그대로 뽑아(src/lib/ai/prompts/generated.ts) 쓰므로, 문서의 P0 를 고치면 이 파일도 같이 고친다.
 *    (lists.test.ts 가 P0 에 적힌 말이 이 목록에 있는지 확인한다)
 *
 * 단어 사이 공백은 있어도 없어도 찾는다 ("효과 보장" → "효과보장"도 찾음). 대소문자는 가리지 않는다.
 * 한 단어인 말(예: "면역")은 공백을 건너 찾지 않는다 ("서 면역"은 찾지 않음).
 */

export interface TermRule {
  /** 찾을 말. 단어 사이 공백은 있어도 없어도 된다 */
  term: string;
  /** 원장님께 보여 줄 이유 */
  label: string;
}

const rules = (label: string, terms: string[]): TermRule[] => terms.map((term) => ({ term, label }));

/** 의료로 오해될 말·효과 단정 (P0 [피부·관리 표현] "쓰지 않는 말") */
export const MEDICAL_TERMS: TermRule[] = rules("의료로 오해될 수 있는 표현", [
  "치료",
  "완치",
  "처방",
  "진료",
  "진단",
  "시술",
  "의학적",
  "의학",
  "임상",
  "재생",
  "영구",
  "부작용",
  "면역",
  "혈액순환",
  "혈행",
  "교정",
]);

export const EFFECT_CLAIM_TERMS: TermRule[] = rules("효과를 단정하는 표현", [
  "즉각 효과",
  "즉각",
  "즉시 효과",
  "효과 보장",
  "보장",
  "리프팅 효과",
  "주름 제거",
  "주름 개선",
  "주름 완화",
  "주름이 사라",
  "기미 제거",
  "기미 개선",
  "기미 완화",
  "여드름 제거",
  "여드름 개선",
  "흉터 제거",
  "흉터 개선",
  "모공 축소",
  "모공이 줄",
  "미백",
  "피부 나이",
  "동안 피부",
  "동안 얼굴",
  "동안 관리",
  "동안 효과",
  "동안 비결",
  "동안 케어",
  "동안으로",
  "v라인",
  "브이라인",
  "얼굴이 작아",
  "작은 얼굴",
  "소두",
  "붓기 제거",
  "붓기 쏙",
  "붓기 빠",
  "붓기가 빠",
  "부기 제거",
  "부기 빠",
  "노폐물",
  "독소",
  "디톡스",
  "셀룰라이트",
  "살 빠",
  "살이 빠",
  "지방 분해",
  "지방 감소",
  "체형 변화",
  "라인 변화",
  "비대칭",
  "뭉침이 풀",
  "뭉침 해소",
  "뭉친 근육이 풀",
]);

/** 최상급 (P0: 최고·최초·유일·1위 같은 최상급. 숫자 "1위"는 숫자 검사도 잡는다) */
export const SUPERLATIVE_TERMS: TermRule[] = rules("최상급 표현", [
  "최고",
  "최초",
  "유일",
  "일위",
  "넘버원",
  "no.1",
  "최상",
  "최강",
  "역대급",
  "충격",
]);

/** 의료 시술과 비교하는 말, 의료 시술·기기 이름 (데이터에 있어도 쓰지 않음, 메뉴명 안은 예외) */
export const MEDICAL_COMPARISON_TERMS: TermRule[] = rules("의료 시술과 비교하는 표현", [
  "시술 없이",
  "병원 대신",
  "병원 못지",
  "필러",
  "보톡스",
]);

export const MEDICAL_DEVICE_TERMS: TermRule[] = rules("의료 시술·기기 이름", [
  "레이저",
  "고주파",
  "초음파",
  "하이푸",
  "니들",
  "주사",
]);

/** 영어 약어처럼 단어 경계가 필요한 기기 이름 */
export const MEDICAL_DEVICE_WORDS: TermRule[] = rules("의료 시술·기기 이름", ["mts", "hifu", "rf"]);

/** BANNED_CLAIMS: 의료·효과 단정·최상급·의료 비교·기기 이름 (후보 제거) */
export const BANNED_CLAIMS: TermRule[] = [
  ...MEDICAL_TERMS,
  ...EFFECT_CLAIM_TERMS,
  ...SUPERLATIVE_TERMS,
  ...MEDICAL_COMPARISON_TERMS,
  ...MEDICAL_DEVICE_TERMS,
];

/** 가격 수준·비교 (P0 사실 규칙 7) */
export const PRICE_LEVEL_TERMS: TermRule[] = rules("가격 수준이나 다른 가게와 비교하는 표현", [
  "최저가",
  "최저",
  "가성비",
  "업계 최저",
  "합리적인 가격",
  "합리적인",
  "부담 없는 가격",
  "어디보다 저렴",
  "저렴한 가격",
  "착한 가격",
]);

/** 조건 없어 보이는 혜택 (P0 이벤트·혜택 표현 2) */
export const UNCONDITIONAL_TERMS: TermRule[] = rules("조건이 없어 보이는 표현", [
  "무조건",
  "누구나",
  "전원",
  "평생",
  "100%",
  "백 퍼센트",
  "공짜",
]);

/** 데이터에 근거가 있어야 쓰는 재촉 표현 (이벤트 조건에 같은 말이 있으면 허용) */
export const URGENCY_TERMS: TermRule[] = rules("근거 없는 재촉 표현", ["오늘만", "마감 임박", "선착순", "곧 마감", "단 하루"]);

/** offerAllowed 가 false 인 칸에서 쓰면 안 되는 혜택 단어 */
export const OFFER_TERMS: TermRule[] = rules("이벤트 조건이 함께 보이지 않는 칸의 혜택 표현", [
  "할인",
  "이벤트",
  "혜택",
  "증정",
  "사은품",
  "무료",
  "쿠폰",
  "특가",
  "세일",
  "프로모션",
  "적립",
]);

/** 혜택 크기를 뜻하는 말 (배너에서는 후보 제거, 그 밖에는 경고 → P9) */
export const BENEFIT_SIZE_TERMS: TermRule[] = rules("혜택 크기를 뜻하는 표현", ["무료", "반값", "공짜", "퍼센트", "반액"]);

/** P10: 보상·대가 표현 (후보 제거) */
export const COMPENSATION_TERMS: TermRule[] = rules("보상이나 대가를 약속하는 표현", [
  "할인",
  "무료",
  "환불",
  "보상",
  "적립",
  "서비스로 드릴",
  "서비스로 해 드릴",
  "쿠폰",
]);

/** P6: 리뷰·후기 작성을 조건으로 하는 안 (지우고 재생성) */
export const REVIEW_CONDITION_TERMS: TermRule[] = rules("리뷰·후기 작성을 조건으로 하는 혜택", ["리뷰", "후기"]);

/** P8: 인과 단정 (경고만) */
export const CAUSAL_TERMS: TermRule[] = rules("성과의 원인을 단정하는 표현", ["덕분에", "효과로", "때문에 늘", "덕분으로"]);

/** P3-1: 원문에 있으면 줄인 글에도 남아 있어야 하는 제한어 */
export const RESTRICTION_TERMS: string[] = [
  "첫 방문",
  "신규",
  "중복",
  "불가",
  "한정",
  "선착순",
  "예약",
  "현장 결제",
  "현금",
  "카드",
  "제외",
  "1인",
  "1회",
  "평일",
  "주말",
];

/** 문구에 남으면 안 되는 데이터 키 이름 (지시 누출) */
export const DATA_KEY_NAMES: string[] = [
  "price",
  "prices",
  "menus",
  "menu",
  "slotId",
  "slotid",
  "slots",
  "shop_data",
  "shop_data_full",
  "params",
  "owner_request",
  "repair_reasons",
  "locked_copy",
  "nearby_copy",
  "current_text",
  "target_event",
  "notice_input",
  "topic_detail",
  "hasPrice",
  "hasDuration",
  "durationMin",
  "benefitText",
  "conditionsShort",
  "firstVisitFacts",
  "searchNames",
  "stationExit",
  "offerAllowed",
  "maxChars",
  "missingInfo",
  "notApplied",
  "candidates",
  "booking",
  "channel",
  "naverBooking",
  "kakaoChannel",
  "instagramDm",
  "avoidWords",
  "undefined",
  "null",
  "NaN",
];

/** 예약 경로 이름 (booking.channel 과 다른 경로가 보이면 후보 제거) */
export const ROUTE_PATTERNS: Record<"naver" | "kakao" | "phone" | "dm" | "website", { pattern: RegExp; label: string }> = {
  // "네이버 플레이스·지도·검색" 처럼 플랫폼을 말하는 것은 예약 경로가 아니다
  naver: { pattern: /네이버(?!\s*(플레이스|지도|검색|블로그))/, label: "네이버" },
  kakao: { pattern: /카톡|카카오/, label: "카카오톡" },
  phone: { pattern: /전화/, label: "전화" },
  dm: { pattern: /(?<![a-z])dm(?![a-z])|디엠/i, label: "DM" },
  website: { pattern: /홈페이지|웹사이트/, label: "홈페이지" },
};
