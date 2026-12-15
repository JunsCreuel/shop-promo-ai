/**
 * 관리 서비스 안내 글 한 곳. 첫 화면(계약 조건 · 진행 순서 · 비교 · 질문)과 자주 묻는 질문 화면이 같이 읽는다.
 * 가격 · 건수는 lib/credits/plans.ts CARE_PACKAGES 에서 읽어 넣는다 (여기에 숫자를 따로 적지 않는다).
 * 표 안의 글(계약 조건 · 비교 · 진행 순서)은 문장이 아니라 이름꼴로, 질문 답은 "네 / 아니요"부터 적는다.
 * 쓰지 않는 말: 매출 · 팔로워 · 노출 약속, 근거 없는 단정(보장 · 100% · 최저가 · 1위), "준비 중" (service.test.ts).
 */
import { CARE_FIRST_MONTH, CARE_FROM, CARE_PACKAGES, fmtMan, fmtWon } from "@/lib/credits/plans";

const LIGHT = CARE_PACKAGES.find((p) => p.id === "light");
const PREMIUM = CARE_PACKAGES.find((p) => p.id === "premium");
/** 방문 촬영이 들어 있는 패키지 이름 (패키지 표가 바뀌면 질문 답도 같이 바뀌게) */
const SHOOT_IN = PREMIUM?.items.some((x) => x.includes("방문 촬영")) ? PREMIUM.name : "";

/** 처음 시작할 때 (패키지 표 아래 이름표 줄) */
export const CARE_START: readonly { label: string; value: string }[] = [
  { label: "첫 달", value: `${LIGHT?.name ?? ""} ${fmtWon(CARE_FIRST_MONTH)}원`.trim() },
  { label: "계약 전 시안", value: "포스터 1장 무료" },
];

/** 계약 조건 표 (이름표 + 값) */
export const CARE_TERMS: readonly { label: string; value: string }[] = [
  { label: "계약 기간", value: "1개월 단위, 최소 기간 없음" },
  { label: "결제", value: "매월 선결제" },
  { label: "해지", value: "다음 결제일 전까지 통보, 위약금 없음" },
  { label: "계정", value: "사장님 소유. 비밀번호 없이 메타 비즈니스 파트너 권한으로 작업" },
  { label: "원본 파일", value: "전부 전달" },
  { label: "광고비", value: "대행료와 별도. 사장님 카드로 광고 플랫폼에 직접 결제" },
  { label: "성과", value: "매출 · 팔로워 수는 약속하지 않음" },
];

/** 한 달 리듬. from = 그 일이 들어 있는 가장 낮은 패키지 (없으면 모든 패키지) */
export const CARE_RHYTHM: readonly { when: string; what: string; from?: string }[] = [
  { when: "첫 주", what: "30분 인터뷰, 사진 모으기나 방문 촬영, 말투와 쓰지 않을 표현 정리, 계정 권한 위임" },
  { when: "매월 25일", what: "다음 달 홍보 계획 캘린더 제안 · 카카오톡 승인" },
  { when: "매주 1회", what: "그 주 게시물 확인 · 승인분만 업로드" },
  { when: "수시", what: "리뷰 · 댓글 답글 초안 전달", from: "스탠다드" },
  { when: "월말", what: "한 장 리포트: 올린 것, 도달 · 저장 · 프로필 방문, 문의와 예약 수, 다음 달 제안", from: "스탠다드" },
];

/** 비교 칸. 줄 = 비용 · 사장님 시간 · 올리기 전 확인 */
export const CARE_COMPARE_ROWS = ["비용", "사장님 시간", "올리기 전 확인"] as const;
export const CARE_COMPARE: readonly { name: string; cells: readonly [string, string, string]; us?: boolean }[] = [
  { name: "직접 하기", cells: ["0원", "기획 · 제작 · 업로드 전부", "사장님"] },
  { name: "AI 도구 쓰기", cells: ["월 6만~30만 원대", "주제 입력 · 결과 확인", "사장님"] },
  { name: "일반 대행사", cells: ["월 20만~140만 원대", "자료 전달 · 검수", "대행사 (계약마다 다름)"] },
  { name: "PROMO", cells: [`월 ${fmtMan(CARE_FROM)}부터`, "첫 주 인터뷰 30분 · 주 1회 승인", "담당자 확인 → 사장님 승인"], us: true },
];
/** 다른 서비스 금액의 기준 (각 서비스 · 재능 마켓이 공개한 요금을 확인한 달) */
export const CARE_COMPARE_NOTE = "타 서비스 비용: 2026년 12월 공개 요금 기준";

/** 자주 묻는 질문 일곱 가지 (첫 화면은 그대로, /help 는 글 한 편씩) */
export const CARE_FAQ: readonly { slug: string; q: string; a: string }[] = [
  { slug: "contract-term", q: "계약 기간이 정해져 있나요?", a: "아니요. 1개월 단위라 한 달만 이용하셔도 돼요." },
  { slug: "cancel", q: "그만두고 싶을 땐 어떻게 하나요?", a: "다음 결제일 전까지 알려 주세요. 위약금은 없어요." },
  { slug: "revisions", q: "수정은 어떻게 하나요?", a: "올리기 전에 시안을 먼저 보여 드려요. 고칠 곳을 반영한 뒤 승인하신 것만 올려요." },
  { slug: "no-photos", q: "가게 사진이 없어도 되나요?", a: `네. 휴대폰으로 찍은 사진이면 돼요.${SHOOT_IN ? ` 방문 촬영은 ${SHOOT_IN}에 1회 들어 있고 추가 옵션으로 더할 수 있어요.` : ""}` },
  { slug: "account-access", q: "인스타그램 비밀번호를 알려 드려야 하나요?", a: "아니요. 메타 비즈니스 설정에서 파트너 권한만 주시면 돼요. 첫 주에 같이 설정해요." },
  { slug: "ad-budget", q: "광고비도 포함인가요?", a: "아니요. 광고비는 사장님 카드로 광고 플랫폼에 직접 결제해요." },
  { slug: "any-industry", q: "우리 업종도 되나요?", a: "네. 병의원은 의료광고 심의 기준에 맞춰 만들어요." },
];

/** 실제 사례 (실제 가게 자료를 받았을 때만 채운다. 비어 있으면 화면에 그 구역이 없다. 지어내지 않는다) */
export type CareCase = { shop: string; industry: string; before: string; after: string; numbers: readonly string[] };
export const CARE_CASES: readonly CareCase[] = [];
