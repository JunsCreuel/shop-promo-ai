/**
 * 릴스 제작 기준 한 곳. 숫자는 레퍼런스 표 두 개에서 나온 값이다 (원본 표는 저장소에 두지 않음).
 * - 쇼츠 116건: 훅 종류 · 훅 틀 · 영상 길이
 * - 릴스 260건: 업종별 글 길이 · 줄 수 · 해시태그 수 · 정보 줄
 * - 쇼츠 12건을 직접 보고 적은 화면 짜임: 영상 내내 위에 고정된 제목, 장면마다 아래쪽 짧은 자막, 끝에 완성 컷 + 가게 이름
 * 화면과 서버가 같이 읽으므로 다른 것을 import 하지 않는다.
 */

export const REEL_KINDS = {
  compare: {
    label: "비교 · 리스트",
    shape: "고정 제목 → 구간 이름표 2~4개 → 끝 장면",
    refs: 13,
    /** 영상 전체 길이(초) */
    seconds: [12, 24],
    /** 장면 하나 길이(초) */
    scene: [2, 6],
    scenes: [2, 4],
  },
  info: {
    label: "정보 · 질문",
    shape: "고정 제목(질문 · 약속) → 사실 한 줄씩 → 끝 장면",
    refs: 30,
    seconds: [13, 35],
    scene: [2.5, 6],
    scenes: [2, 6],
  },
  process: {
    label: "과정 그대로",
    shape: "고정 제목 → 순서대로 짧은 자막 → 완성 컷",
    refs: 17,
    seconds: [15, 60],
    scene: [2, 8],
    scenes: [3, 10],
  },
} as const;
export type ReelKind = keyof typeof REEL_KINDS;
export const REEL_KIND_IDS = Object.keys(REEL_KINDS) as ReelKind[];

/** 끝 장면(가게 이름 + 한 줄) 길이 */
export const ENDING_SECONDS = 2.5;

/** 글 아래 정보 줄 순서: 표에서 그 업종 글에 자주 붙은 것부터 */
export type InfoKey = "price" | "address" | "hours" | "booking";
export const INFO_LABEL: Record<InfoKey, string> = { price: "가격", address: "위치", hours: "영업시간", booking: "예약" };

type IndustryRule = {
  label: string;
  /** 올릴 글 길이(글자) · 줄 수의 가운데 값. 표에 없는 업종은 가게가 직접 올린 글 28건의 값 */
  chars: number;
  lines: number;
  info: readonly InfoKey[];
  /** 추천 틀 순서 */
  kinds: readonly ReelKind[];
  /** 의료 · 미용 시술 업종: 의료광고에 쓸 수 없는 말을 걸러낸다 */
  medical?: true;
};

const OWN_SHOP = { chars: 392, lines: 17 } as const;

export const REEL_INDUSTRIES = {
  food: { label: "음식점", chars: 321, lines: 13, info: ["address", "hours", "price", "booking"], kinds: ["process", "info", "compare"] },
  cafe: { label: "카페 · 베이커리", chars: 470, lines: 18, info: ["address", "hours", "price", "booking"], kinds: ["process", "compare", "info"] },
  stay: { label: "숙박", chars: 543, lines: 20, info: ["booking", "price", "address", "hours"], kinds: ["info", "compare", "process"] },
  hair: { label: "헤어", chars: 307, lines: 12, info: ["booking", "address", "price", "hours"], kinds: ["compare", "info", "process"] },
  nail: { label: "네일", chars: 206, lines: 8, info: ["booking", "price", "address", "hours"], kinds: ["process", "compare", "info"] },
  skin: { label: "에스테틱 · 피부관리", ...OWN_SHOP, info: ["booking", "price", "address", "hours"], kinds: ["process", "info", "compare"], medical: true },
  fitness: { label: "헬스 · 필라테스", ...OWN_SHOP, info: ["booking", "price", "address", "hours"], kinds: ["compare", "info", "process"] },
  clinic: { label: "병의원", ...OWN_SHOP, info: ["booking", "hours", "address"], kinds: ["info", "process", "compare"], medical: true },
  academy: { label: "학원", ...OWN_SHOP, info: ["booking", "address", "hours", "price"], kinds: ["info", "compare", "process"] },
  flower: { label: "꽃집", ...OWN_SHOP, info: ["booking", "price", "address", "hours"], kinds: ["process", "compare", "info"] },
} as const satisfies Record<string, IndustryRule>;
export type ReelIndustry = keyof typeof REEL_INDUSTRIES;
export const REEL_INDUSTRY_IDS = Object.keys(REEL_INDUSTRIES) as ReelIndustry[];
export const industryRule = (id: ReelIndustry): IndustryRule => REEL_INDUSTRIES[id];

/** 올릴 글 첫 줄(16~30자에 가장 많이 몰림) · 해시태그 수(다섯 개가 가장 많음) */
export const POST_FIRST = { min: 8, max: 30 } as const;
export const POST_TAGS = 5;

/**
 * 훅 제목 틀. 쇼츠 표의 "훅 틀" 칸에서 업종을 가리지 않고 쓸 수 있는 것만 고르고 빈칸 이름을 풀었다.
 * 유명인 · 말장난 밈 · 감량 수치 · 치료 전후는 넣지 않는다.
 */
export const HOOK_FRAMES: Record<ReelKind, readonly string[]> = {
  compare: [
    "[서비스] 1일차 / [연차]",
    "[초보] vs [고수] [상황]일 때",
    "[장소] 등급별 [모습]",
    "[분야] 초보 · 고수 · 강사 [물건] 특징",
    "[분야] 기간별 [물건] 특징",
    "[직업]의 이상과 현실",
    "[A] · [B] 차이점",
  ],
  info: [
    "[문제] 갑자기 생겼을 때 방법",
    "[기간] 넘은 [물건]은 어떤 상태일까?",
    "[업종]에서 제일 [형용사] [상품]은?",
    "[서비스] 후 [관리] 하는 방법",
    "[직업]이 알려 주는 [생활 습관] [숫자]가지",
    "[직업]이 [정보] 공개 안 하는 이유",
    "일주일에 [횟수]는 하는 루틴",
    "[상품] 비용은 얼마?",
  ],
  process: [
    "[상품] 제작하기",
    "[서비스] 과정",
    "[기념일] [상품]",
    "[상품]을 만들었다",
    "[요일] 출근 보고서 ([오늘 만든 것]을 만들었다는 뜻)",
    "[재료]로 [상품] 만들기",
  ],
};
