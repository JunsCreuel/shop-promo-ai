/**
 * 관리 서비스 안내 글 한 곳. 첫 화면(진행 순서 · 질문)과 자주 묻는 질문 화면이 같이 읽는다.
 * 가격 · 건수는 lib/credits/plans.ts CARE_PACKAGES 에서 읽어 넣는다 (여기에 숫자를 따로 적지 않는다).
 * 표 안의 글(진행 순서)은 문장이 아니라 이름꼴로, 질문 답은 합니다체로 적는다.
 * 쓰지 않는 말: 매출 · 팔로워 · 노출 약속, 근거 없는 단정(보장 · 100% · 최저가 · 1위), "준비 중" (service.test.ts).
 */
import { CARE_DEAL_SHOPS, CARE_PACKAGES } from "@/lib/credits/plans";

/** 매달 맡는 일 네 가지 (첫 화면 서비스 소개) */
export const CARE_JOBS: readonly { name: string; what: string }[] = [
  { name: "홍보 일정", what: "다음 달에 알릴 내용과 날짜를 먼저 제안" },
  { name: "촬영과 포스터", what: "메뉴 · 매장 촬영, 포스터 인쇄와 매장 배송" },
  { name: "인스타그램 · 스레드", what: "게시물 기획, 글 작성, 게시" },
  { name: "네이버 플레이스", what: "메뉴 · 가격 · 영업시간 수정" },
];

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

/** 자주 묻는 질문 아홉 가지 (첫 화면은 펼쳐 보기, /help 는 글 한 편씩). 답은 합니다체 */
export const CARE_FAQ: readonly { slug: string; q: string; a: string }[] = [
  { slug: "contract-term", q: "최소 계약 기간이 있나요?", a: "프로모는 1개월 단위로 계약합니다. 한 달간 이용한 후 연장 여부를 결정하실 수 있습니다." },
  { slug: "cancel", q: "해지하려면 어떻게 해야 하나요?", a: "다음 결제일 전까지 담당자에게 알려 주세요. 별도의 해지 위약금은 없습니다." },
  { slug: "revisions", q: "수정 요청은 어떻게 전달하나요?", a: "시안을 확인하고 변경할 부분과 유지할 부분을 알려 주세요. 담당자가 의견을 정리해 디자이너에게 전달하고 수정본을 보내드립니다. 승인하신 버전만 인쇄하거나 게시합니다." },
  { slug: "no-photos", q: "매장에 사진이 없어도 이용할 수 있나요?", a: "첫 달에 담당자가 방문해 메뉴와 매장을 촬영합니다. 라이트는 둘째 달부터 매장에서 보내주신 사진을 사용합니다. 휴대폰 사진도 가능합니다." },
  { slug: "account-access", q: "인스타그램 비밀번호가 필요한가요?", a: "비밀번호를 요청하지 않습니다. 첫 주에 담당자가 메타 비즈니스에서 운영에 필요한 권한을 설정하는 과정을 안내합니다." },
  { slug: "ad-budget", q: "월 이용료에 광고비도 포함되나요?", a: "광고비는 월 이용료와 별도입니다. 광고를 집행할 경우 사장님이 등록한 결제 수단으로 광고 플랫폼에 직접 결제합니다." },
  { slug: "any-industry", q: "어떤 업종이 이용할 수 있나요?", a: "카페, 음식점, 베이커리, 미용실, 피트니스 등 다양한 매장에서 이용할 수 있습니다. 광고에 별도 기준이 적용되는 업종은 상담 후 가능한 업무 범위를 안내합니다." },
  { slug: "print-delivery", q: "포스터 인쇄는 어디에 맡기면 되나요?", a: "프로모가 제휴 인쇄소에 발주하고 매장까지 배송을 챙깁니다. 인쇄 전에 시안과 규격, 수량을 확인합니다." },
  { slug: "monthly-topics", q: "매달 홍보 주제를 직접 정해야 하나요?", a: "프로모가 다음 달 홍보 일정을 먼저 제안합니다. 신메뉴 출시나 휴무처럼 달라지는 일정이 있다면 알려 주세요. 계획에 반영하겠습니다." },
];

/** 실제 사례 (실제 가게 자료를 받았을 때만 채운다. 비어 있으면 화면에 그 구역이 없다. 지어내지 않는다) */
export type CareCase = { shop: string; industry: string; before: string; after: string; numbers: readonly string[] };
export const CARE_CASES: readonly CareCase[] = [];

/** 첫 화면 수정 과정 예시 (가상 매장): 사장님 메시지 셋 → 디자이너가 받는 수정 지시 한 건 */
export const CARE_REVISION = {
  shop: "밀담 베이커리",
  says: ["사진이랑 빨간 배경은 마음에 들어요.", "한글 메뉴명만 좀 더 크게 해 주세요.", "인스타는 그대로 두고요."],
  rows: [
    { label: "작업 대상", value: "유리문 포스터 · 첫 시안" },
    { label: "바꿀 부분", value: "한글 메뉴명 ‘쪽파 크림치즈 베이글’ 확대" },
    { label: "유지할 부분", value: "제품 사진, 붉은 배경, 영문 제목" },
    { label: "적용 범위", value: "포스터 1종 (인스타그램은 그대로)" },
    { label: "승인 후", value: "승인한 수정본만 인쇄 · 매장 배송" },
  ],
} as const;

/** 게시 기록 예시: 첫 화면 달력(1월)의 세 가지 */
export const CARE_LOG: readonly { what: string; where: string; ok: string; up: string }[] = [
  { what: "새해 인사", where: "인스타 게시물", ok: "12. 30.", up: "1. 1." },
  { what: "신메뉴 출시", where: "인스타 카드뉴스", ok: "1. 11.", up: "1. 13." },
  { what: "설 선물 세트", where: "인스타 · 포스터", ok: "1. 22.", up: "1. 25." },
];
/** 월말 리포트에 들어가는 것. 재지 않은 수치를 적지 않고 어디서 옮기는지만 적는다 */
export const CARE_REPORT: readonly { label: string; value: string }[] = [
  { label: "올린 것", value: `${CARE_LOG.length}건과 게시물 링크` },
  { label: "반응", value: "도달 · 저장 · 프로필 방문 (인스타그램 통계 기준)" },
  { label: "문의와 예약", value: "사장님께 확인한 건수" },
  { label: "다음 달 제안", value: "졸업 · 입학 시즌" },
];
