/**
 * 관리 서비스 안내 글 한 곳. 첫 화면(진행 순서 · 질문)과 자주 묻는 질문 화면이 같이 읽는다.
 * 가격 · 건수는 lib/credits/plans.ts CARE_PACKAGES 에서 읽어 넣는다 (여기에 숫자를 따로 적지 않는다).
 * 표 안의 글(진행 순서)은 문장이 아니라 이름꼴로, 질문 답은 합니다체로 적는다.
 * 쓰지 않는 말: 매출 · 팔로워 · 노출 약속, 근거 없는 단정(보장 · 100% · 최저가 · 1위), "준비 중" (service.test.ts).
 */
import { CARE_DEAL_SHOPS, CARE_PACKAGES } from "@/lib/credits/plans";

const LIGHT = CARE_PACKAGES.find((p) => p.id === "light");

/** 할인 조건 · 처음 시작할 때 · 방문 촬영이 되는 지역 (패키지 표 아래 이름표 줄) */
export const CARE_START: readonly { label: string; value: string }[] = [
  { label: CARE_PACKAGES.filter((p) => p.list).map((p) => p.name).join(" · "), value: `선착순 ${CARE_DEAL_SHOPS}곳 한정 할인` },
  { label: "계약 전 시안", value: "포스터 1장 무료" },
  { label: "방문 촬영 지역", value: "부산 · 김해 (그 밖의 지역은 상담 시 확인)" },
];

/** 한 달 리듬. from = 그 일이 들어 있는 가장 낮은 패키지 (없으면 모든 패키지) */
export const CARE_RHYTHM: readonly { when: string; what: string; from?: string }[] = [
  { when: "첫 주", what: "30분 인터뷰, 메뉴 · 매장 방문 촬영, 말투와 쓰지 않을 표현 정리, 계정 권한 위임" },
  { when: "매월 25일", what: "다음 달 홍보 계획 캘린더 제안 · 카카오톡 승인" },
  { when: "매주 1회", what: "그 주 게시물 확인 · 승인분만 업로드" },
  { when: "수시", what: "리뷰 · 댓글 답글 초안 전달", from: "스탠다드" },
  { when: "월말", what: "한 장 리포트: 올린 것, 도달 · 저장 · 프로필 방문, 문의와 예약 수, 다음 달 제안", from: "스탠다드" },
];

/** 자주 묻는 질문의 묶음 (첫 화면 순서) */
export const CARE_FAQ_GROUPS = ["서비스 이용 및 계약", "콘텐츠 제작 및 운영", "비용 및 서비스 범위"] as const;
/** 자주 묻는 질문 일곱 가지 (첫 화면은 묶음마다, /help 는 글 한 편씩). 답은 합니다체 */
export const CARE_FAQ: readonly { slug: string; group: (typeof CARE_FAQ_GROUPS)[number]; q: string; a: string }[] = [
  { slug: "contract-term", group: "서비스 이용 및 계약", q: "최소 계약 기간이 있나요?", a: "프로모는 1개월 단위로 계약을 진행합니다. 별도의 장기 약정 없이 한 달간 서비스를 이용해 보신 후 연장 여부를 결정하실 수 있습니다." },
  { slug: "cancel", group: "서비스 이용 및 계약", q: "서비스 해지 절차는 어떻게 되나요?", a: "다음 결제일 전까지 담당자에게 해지 의사를 전달해 주시면 됩니다. 별도의 해지 위약금은 발생하지 않습니다." },
  { slug: "revisions", group: "콘텐츠 제작 및 운영", q: "제작된 홍보물은 수정이 가능한가요?", a: "모든 홍보물은 인쇄 및 게시 전 사전 검토를 거칩니다. 시안을 확인하신 후 요청해 주신 수정 사항을 반영하며, 최종 승인된 결과물에 한해 인쇄 및 게시를 진행합니다." },
  {
    slug: "no-photos",
    group: "콘텐츠 제작 및 운영",
    q: "보유하고 있는 매장 사진이 없어도 이용할 수 있나요?",
    a: `서비스 이용 첫 달에는 프로모 담당자가 매장을 직접 방문하여 주요 메뉴와 매장 전경 등을 촬영합니다. ${LIGHT?.name ?? ""} 요금제의 경우 둘째 달부터 매장에서 제공해 주시는 사진을 활용해 콘텐츠를 제작합니다. 스마트폰으로 촬영한 사진도 활용 가능합니다.`,
  },
  { slug: "account-access", group: "콘텐츠 제작 및 운영", q: "인스타그램 계정의 비밀번호를 공유해야 하나요?", a: "계정 비밀번호를 공유하실 필요는 없습니다. 메타 비즈니스 설정을 통해 운영에 필요한 파트너 권한만 부여받아 관리합니다. 서비스 시작 첫 주에 담당자가 권한 설정 절차를 함께 안내해 드립니다." },
  {
    slug: "ad-budget",
    group: "비용 및 서비스 범위",
    q: "월 이용료에 광고 집행 비용도 포함되나요?",
    a: "월 이용료에는 계약한 요금제에 따른 홍보물 제작 및 채널 운영 비용이 포함됩니다. 유료 광고 집행 비용은 별도이며, 광고 플랫폼에 등록하신 매장 명의의 결제 수단으로 직접 결제하실 수 있습니다.",
  },
  {
    slug: "any-industry",
    group: "비용 및 서비스 범위",
    q: "어떤 업종에서 서비스를 이용할 수 있나요?",
    a: "카페, 음식점, 베이커리, 미용실, 피트니스 등 다양한 업종의 매장을 대상으로 서비스를 제공합니다. 업종별 특성과 주요 고객층을 고려해 홍보 방향을 수립하며, 병·의원 등 광고 관련 규정이 적용되는 업종은 사전 상담을 통해 제작 및 운영 가능 범위를 안내해 드립니다.",
  },
];

/** 실제 사례 (실제 가게 자료를 받았을 때만 채운다. 비어 있으면 화면에 그 구역이 없다. 지어내지 않는다) */
export type CareCase = { shop: string; industry: string; before: string; after: string; numbers: readonly string[] };
export const CARE_CASES: readonly CareCase[] = [];

/** 첫 화면 작업 과정 예시 (지어낸 가게). 값은 채널 예시와 같은 것만 */
export const CARE_PROPOSAL = {
  ask: "크리스마스 케이크 예약, 이번 주에 알릴까요?",
  rows: [
    { who: "사장님이 준비할 일", what: "케이크 이름 · 가격 · 예약 마감일 확인" },
    { who: "담당자가 맡을 일", what: "촬영, 포스터와 게시물 제작, 승인받은 시안 업로드" },
  ],
  fix: "가격이 더 크게 보이면 좋겠어요",
} as const;

/** 게시 기록 예시: 첫 화면 달력(1월)의 세 가지 */
export const CARE_LOG: readonly { what: string; where: string; ok: string; up: string }[] = [
  { what: "새해 인사", where: "인스타 게시물", ok: "12. 30.", up: "1. 1." },
  { what: "딸기 신메뉴", where: "인스타 카드뉴스", ok: "1. 11.", up: "1. 13." },
  { what: "설 선물 예약", where: "인스타 · 포스터", ok: "1. 22.", up: "1. 25." },
];
/** 월말 리포트에 들어가는 것. 재지 않은 수치를 적지 않고 어디서 옮기는지만 적는다 */
export const CARE_REPORT: readonly { label: string; value: string }[] = [
  { label: "올린 것", value: `${CARE_LOG.length}건과 게시물 링크` },
  { label: "반응", value: "도달 · 저장 · 프로필 방문 (인스타그램 통계 기준)" },
  { label: "문의와 예약", value: "사장님께 확인한 건수" },
  { label: "다음 달 제안", value: "졸업 · 입학 케이크 예약" },
];
