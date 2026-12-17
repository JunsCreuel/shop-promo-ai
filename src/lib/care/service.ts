/**
 * 관리 서비스 안내 글 한 곳. 첫 화면(진행 순서 · 질문)과 자주 묻는 질문 화면이 같이 읽는다.
 * 가격 · 건수는 lib/credits/plans.ts CARE_PACKAGES 에서 읽어 넣는다 (여기에 숫자를 따로 적지 않는다).
 * 표 안의 글(진행 순서)은 문장이 아니라 이름꼴로, 질문 답은 "네 / 아니요"부터 적는다.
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

/** 자주 묻는 질문 일곱 가지 (첫 화면은 그대로, /help 는 글 한 편씩) */
export const CARE_FAQ: readonly { slug: string; q: string; a: string }[] = [
  { slug: "contract-term", q: "계약 기간이 정해져 있나요?", a: "아니요. 1개월 단위라 한 달만 이용하셔도 돼요." },
  { slug: "cancel", q: "그만두고 싶을 땐 어떻게 하나요?", a: "다음 결제일 전까지 알려 주세요. 위약금은 없어요." },
  { slug: "revisions", q: "수정은 어떻게 하나요?", a: "올리기 전에 시안을 먼저 보여 드려요. 고칠 곳을 반영한 뒤 승인하신 것만 올려요." },
  { slug: "no-photos", q: "가게 사진이 없어도 되나요?", a: `네. 첫 달에 저희가 방문해서 메뉴와 매장을 찍어 드려요. ${LIGHT?.name ?? ""}는 둘째 달부터 휴대폰으로 찍은 사진을 보내 주시면 돼요.` },
  { slug: "account-access", q: "인스타그램 비밀번호를 알려 드려야 하나요?", a: "아니요. 메타 비즈니스 설정에서 파트너 권한만 주시면 돼요. 첫 주에 같이 설정해요." },
  { slug: "ad-budget", q: "광고비도 포함인가요?", a: "아니요. 광고비는 사장님 카드로 광고 플랫폼에 직접 결제해요." },
  { slug: "any-industry", q: "우리 업종도 되나요?", a: "네. 병의원은 의료광고 심의 기준에 맞춰 만들어요." },
];

/** 실제 사례 (실제 가게 자료를 받았을 때만 채운다. 비어 있으면 화면에 그 구역이 없다. 지어내지 않는다) */
export type CareCase = { shop: string; industry: string; before: string; after: string; numbers: readonly string[] };
export const CARE_CASES: readonly CareCase[] = [];

/** 첫 화면 작업 과정 예시 (지어낸 가게). 값은 채널 예시와 같은 것만 */
export const CARE_PROPOSAL = {
  ask: "베이글을 반으로 잘라서 쪽파 크림치즈가 얼마나 들어가는지 보여 줄까요?",
  rows: [
    { who: "사장님이 준비할 일", what: "메뉴 이름 확인, 베이글 사진 한 장 전달" },
    { who: "담당자가 맡을 일", what: "사진 보정, 포스터 디자인, 최종 확인 후 인쇄·배송" },
  ],
  fix: "한글 메뉴명을 더 크게 써 주세요.",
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
