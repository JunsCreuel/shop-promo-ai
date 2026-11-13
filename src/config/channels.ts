import type { Country } from "@/lib/locale/locales";

/**
 * 행사 홍보 세트의 채널 규격 (2026-11-13 사용자 결정). 채널 이름·글자 수·꼭 들어갈 값은 여기 한 곳에만 둔다.
 * 생성 코드(lib/event/plan.ts)·검사 코드(lib/event/verify.ts)·지시문은 이 설정을 읽어서 만든다 (채널을 코드에 직접 박지 않음).
 *
 * 글자 수의 출처 표시 (limitSource):
 *  - "platform"   : 플랫폼 공식 도움말에서 확인한 제한값 (출처 주석 필수)
 *  - "ours"       : 플랫폼 제한이 아니라 우리 기준 (읽기 좋은 길이로 우리가 정함)
 *  - "unverified" : 플랫폼에 제한이 있을 수 있지만 공식 값을 아직 확인 못 함 → 사용자가 정한 임시 값. 확인되면 바꾼다
 * 이미지 크기는 채널의 image 칸에 둔다 (③ 피드 이미지, 2026-11-13).
 */

// 인스타 스토리는 뺐다 (2026-11-13 사용자 결정 "인스타 스토리 항목은 아예 지워도 될 것 같아")
export const CHANNEL_IDS = ["ig_feed", "naver_booking", "naver_place_news"] as const;
export type ChannelId = (typeof CHANNEL_IDS)[number];

/** 채널 묶음: 공통(어느 나라든) / 한국 전용 */
export const BUNDLES = {
  common: ["ig_feed"],
  kr: ["naver_booking", "naver_place_news"],
} as const satisfies Record<string, readonly ChannelId[]>;
export type BundleId = keyof typeof BUNDLES;

/** 나라마다 세트에 넣는 묶음 */
export const SET_BUNDLES: Record<Country, BundleId[]> = {
  KR: ["common", "kr"],
};

/**
 * 결과 문구에 꼭 들어가야 하는 값 (lib/event/verify.ts 가 확인).
 * allPrices = 모든 시술의 행사가 / anyPrice = 행사가 하나 이상 / period = 시작일(있으면)·종료일 / endDate = 종료일
 * target = 대상·조건 그대로 / notice = 주의사항 그대로(있을 때) / treatmentNames = 모든 시술 이름 그대로
 * booking = 예약 방법 / phoneIfPhoneBooking = 전화 예약(전화·둘 다)이면 전화번호 / areaTag = 해시태그 중 하나에 동네 이름
 * careEvidence = (근거 칸에 붙임) 본문에 쓴 관리 순서 줄이 사장님이 입력한 줄과 같고 본문에 실제로 들어갔는지 (2.1, 2026-11-13)
 * ── 소통형 피드 (2026-11-13 사용자 지시 "공지형 정보글이 아니라 원장님이 말을 거는 소통형") ──
 * feedStyle = 구분선(━━━) 위는 대화·아래는 정보 블록 / 대화 마지막 문단은 댓글을 부르는 질문(?) / "~습니다·~합니다" 공지체 금지 /
 *             URL 금지 / 대화 문단마다 이모지 0~1개 / 시술 설명(소요 시간·관리 순서·추천 대상)을 입력했으면 350자 이상
 * noExampleCopy = 대화 부분에 업종 예시(config/feed-examples)와 12자 이상 똑같이 이어지는 구간이 없어야 함
 * noStoreTag = 해시태그에 가게 이름을 넣지 않음
 * abDiffer = (채널 전체) 본문 A·B 의 첫 세 문장이 서로 비슷하면 실패
 * imagePlain = (이미지 큰 문구, ③ 2026-11-13 사용자 선택 가) 숫자·가게 이름 없이 — 가격·기간·가게 이름은 이미지에 코드가 입력값 그대로 따로 그린다
 */
export type MustRule =
  | "allPrices"
  | "anyPrice"
  | "period"
  | "endDate"
  | "target"
  | "notice"
  | "treatmentNames"
  | "booking"
  | "phoneIfPhoneBooking"
  | "areaTag"
  | "careEvidence"
  | "feedStyle"
  | "noExampleCopy"
  | "noStoreTag"
  | "abDiffer"
  | "imagePlain";

export type FieldSpec = {
  /** AI 응답 JSON 의 칸 이름 */
  key: string;
  /** text = 글 한 칸 / lines = 짧은 줄 여러 개 / tags = 해시태그 목록 */
  kind: "text" | "lines" | "tags";
  /** 글자 수 상한 (lines·tags 는 한 줄·한 태그마다) */
  maxChars: number;
  minItems?: number;
  maxItems?: number;
  limitSource: "platform" | "ours" | "unverified";
  /** 이 칸에 꼭 들어가야 하는 값 */
  must?: MustRule[];
  /** 손님에게 보여 주지 않는 검사용 칸 (예: 본문에 쓴 관리 순서 근거) */
  hidden?: boolean;
};

/** 채널 이미지 규격 (limitSource 는 글자 수와 같은 뜻, source = 확인한 공식 도움말) */
export type ImageSpec = { width: number; height: number; limitSource: FieldSpec["limitSource"]; source?: string };

export type ChannelSpec = {
  id: ChannelId;
  bundle: BundleId;
  fields: FieldSpec[];
  /** 이 채널에 올릴 이미지 크기 (없으면 글만) */
  image?: ImageSpec;
  /** 채널 안 모든 칸을 합친 글에 꼭 들어가야 하는 값 */
  must?: MustRule[];
};

export const CHANNELS: Record<ChannelId, ChannelSpec> = {
  ig_feed: {
    id: "ig_feed",
    bundle: "common",
    fields: [
      // 우리 기준 (플랫폼 제한 아님): 본문 1,000자 이내 (2.1 보강, 2026-11-13 사용자 결정 — 600자에서 늘림).
      // 인스타 본문 제한은 2,200자로 흔히 알려져 있으나 공식 도움말로 확인하지 못함
      // 소통형 본문 두 가지 (2026-11-13 사용자 지시): A = 고민 공감형(첫 줄이 손님 고민 질문), B = 원장님 이야기형(첫 줄이 원장님 요즘 생각·계절 이야기)
      { key: "captionA", kind: "text", maxChars: 1000, limitSource: "ours", must: ["treatmentNames", "allPrices", "period", "target", "booking", "phoneIfPhoneBooking", "notice", "feedStyle", "noExampleCopy"] },
      { key: "captionB", kind: "text", maxChars: 1000, limitSource: "ours", must: ["treatmentNames", "allPrices", "period", "target", "booking", "phoneIfPhoneBooking", "notice", "feedStyle", "noExampleCopy"] },
      // 해시태그 정확히 5개, 순서 = 시술 종류 / 넓은 카테고리 / 지역+업종 / 지역+시술 / 동네+업종, 가게 이름 태그 금지 (2026-11-13 사용자 결정).
      // 출처: 사용자 제공 정보 "인스타그램 한도는 게시물당 5개 (2025년 12월부터)" — 공식 도움말은 내가 직접 확인하지 못함
      { key: "hashtags", kind: "tags", maxChars: 30, minItems: 5, maxItems: 5, limitSource: "ours", must: ["areaTag", "noStoreTag"] },
      // 검사용 근거 칸 (손님에게 안 보임): 본문 "관리 소개"에 쓴 관리 순서 줄 — 입력한 줄 그대로여야 함 (2.1 사용자 승인 D-2)
      { key: "careSteps", kind: "lines", maxChars: 60, minItems: 0, maxItems: 12, limitSource: "ours", must: ["careEvidence"], hidden: true },
      // 피드 이미지에 크게 들어갈 문구 (③, 2026-11-13 사용자 선택 가). 우리 기준 14자 (1080 너비에 큰 글자 두 줄)
      { key: "imageHeadline", kind: "text", maxChars: 14, limitSource: "ours", must: ["imagePlain"] },
    ],
    must: ["abDiffer"],
    // 4:5 세로 1080×1350 — 인스타그램 공식 도움말 help.instagram.com/1631821640426723 (2026-11-13 사용자 확인)
    image: { width: 1080, height: 1350, limitSource: "platform", source: "help.instagram.com/1631821640426723" },
  },
  naver_booking: {
    id: "naver_booking",
    bundle: "kr",
    fields: [
      // 제한 미확인: 네이버 예약 상품명 공식 글자 수를 찾지 못함 → 사용자가 정한 임시 값 25자 (2026-11-13)
      { key: "productName", kind: "text", maxChars: 25, limitSource: "unverified" },
      // 제한 미확인: 네이버 예약 상품 설명 공식 글자 수를 찾지 못함 → 사용자가 정한 임시 값 300자 (2026-11-13)
      { key: "description", kind: "text", maxChars: 300, limitSource: "unverified", must: ["treatmentNames", "allPrices", "period", "target", "notice"] },
    ],
  },
  naver_place_news: {
    id: "naver_place_news",
    bundle: "kr",
    fields: [
      // 제한 미확인: 스마트플레이스 새소식 공식 글자 수를 찾지 못함 → 사용자가 정한 임시 값 500자 (2026-11-13)
      { key: "body", kind: "text", maxChars: 500, limitSource: "unverified", must: ["treatmentNames", "allPrices", "period", "target", "booking", "phoneIfPhoneBooking", "notice"] },
    ],
  },
};

/** 그 나라 세트에 들어가는 채널 (묶음 순서대로) */
export function channelsFor(country: Country): ChannelSpec[] {
  return SET_BUNDLES[country].flatMap((b) => BUNDLES[b].map((id) => CHANNELS[id]));
}
