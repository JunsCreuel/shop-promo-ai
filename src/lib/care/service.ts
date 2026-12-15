/**
 * 관리 서비스 안내 글 한 곳. 첫 화면(계약 조건 · 진행 순서 · 비교 · 질문)과 자주 묻는 질문 화면이 같이 읽는다.
 * 가격 · 건수는 lib/credits/plans.ts CARE_PACKAGES 에서 읽어 넣는다 (여기에 숫자를 따로 적지 않는다).
 * 쓰지 않는 말: 매출 · 팔로워 · 노출 약속, 근거 없는 단정(보장 · 100% · 최저가 · 1위), "준비 중" (service.test.ts).
 */
import { CARE_FROM, CARE_PACKAGES, fmtMan } from "@/lib/credits/plans";

const PREMIUM = CARE_PACKAGES.find((p) => p.id === "premium");
/** 방문 촬영이 들어 있는 패키지 이름 (패키지 표가 바뀌면 질문 답도 같이 바뀌게) */
const SHOOT_IN = PREMIUM?.items.some((x) => x.includes("방문 촬영")) ? PREMIUM.name : "";

/** 계약 조건 여섯 가지 */
export const CARE_TERMS: readonly { title: string; body: string }[] = [
  { title: "월 단위 계약", body: "매달 먼저 결제하고, 최소 계약 기간이 없어요." },
  { title: "위약금 없음", body: "다음 결제일 전에 알려 주시면 거기서 끝나요." },
  { title: "계정은 사장님 것", body: "비밀번호를 받지 않아요. 메타 비즈니스 파트너 권한 같은 공식 위임 방식으로 일해요." },
  { title: "원본 파일 전달", body: "만든 원본 파일은 모두 넘겨 드려요." },
  { title: "광고비는 따로", body: "광고비는 사장님 카드로 플랫폼에 직접 결제해요. 대행료와 섞지 않아요." },
  { title: "약속하는 것", body: "매출과 팔로워 수는 약속하지 않아요. 패키지에 적힌 작업 건수를 약속해요." },
];

/** 한 달 리듬. from = 그 일이 들어 있는 가장 낮은 패키지 (없으면 모든 패키지) */
export const CARE_RHYTHM: readonly { when: string; what: string; from?: string }[] = [
  { when: "첫 주", what: "30분 인터뷰, 사진 모으기나 방문 촬영, 말투와 쓰지 않을 표현 정리, 계정 권한 위임" },
  { when: "매월 25일", what: "다음 달 홍보 캘린더를 제안하고 카카오톡으로 승인받아요" },
  { when: "매주 1회", what: "그 주에 올릴 것을 한 번에 보여 드리고, 승인받은 것만 올려요" },
  { when: "수시", what: "리뷰와 댓글에 달 답글 초안을 보내 드려요", from: "스탠다드" },
  { when: "월말", what: "한 장 리포트: 올린 것, 도달 · 저장 · 프로필 방문, 문의와 예약 수, 다음 달 제안", from: "스탠다드" },
];
/** 사장님이 쓰는 시간 (첫 주 인터뷰는 정해 둔 길이, 그 뒤는 목표) */
export const CARE_OWNER_TIME = "사장님 시간: 첫 주 인터뷰 30분, 그 뒤로는 승인만. 한 달 30분 안쪽이 목표예요.";

/** 비교 칸. 줄 = 비용 · 사장님 시간 · 책임 */
export const CARE_COMPARE_ROWS = ["비용", "사장님 시간", "책임"] as const;
export const CARE_COMPARE: readonly { name: string; cells: readonly [string, string, string]; us?: boolean }[] = [
  { name: "직접 하기", cells: ["0원", "기획 · 제작 · 올리기를 모두 직접", "사장님"] },
  { name: "AI 도구 쓰기", cells: ["월 6만~30만 원대", "주제 입력과 결과 확인을 직접", "사장님"] },
  { name: "일반 대행사", cells: ["월 20만~140만 원대", "자료 전달과 검수", "대행사 (조건은 계약마다 달라요)"] },
  { name: "PROMO", cells: [`월 ${fmtMan(CARE_FROM)}부터`, "첫 주 인터뷰 30분, 그 뒤로는 승인만", "담당자가 확인하고, 사장님 승인 뒤에 올려요"], us: true },
];
/** 다른 서비스 금액의 기준 (각 서비스 · 재능 마켓이 공개한 요금을 확인한 달) */
export const CARE_COMPARE_NOTE = "다른 방법의 비용은 2026년 12월에 공개된 요금을 기준으로 적었어요.";

/** 자주 묻는 질문 일곱 가지 (첫 화면은 그대로, /help 는 글 한 편씩) */
export const CARE_FAQ: readonly { slug: string; q: string; a: string }[] = [
  { slug: "contract-term", q: "계약 기간이 정해져 있나요?", a: "월 단위예요. 최소 계약 기간이 없어서 한 달만 해 보셔도 돼요." },
  { slug: "cancel", q: "그만두고 싶을 땐 어떻게 하나요?", a: "다음 결제일 전에 알려 주시면 돼요. 위약금이 없고, 그동안 만든 원본 파일은 모두 드려요." },
  { slug: "revisions", q: "수정은 어떻게 하나요?", a: "올리기 전에 시안을 먼저 보여 드려요. 고칠 곳을 말씀해 주시면 반영하고, 승인하신 것만 올려요." },
  { slug: "no-photos", q: "가게 사진이 없어도 되나요?", a: `휴대폰으로 찍어 두신 사진부터 시작해요. 첫 주에 사진을 함께 모아요.${SHOOT_IN ? ` ${SHOOT_IN}에는 방문 촬영 1회가 들어 있고, 방문 촬영만 따로 더할 수도 있어요.` : ""}` },
  { slug: "account-access", q: "인스타그램 비밀번호를 알려 드려야 하나요?", a: "아니요. 계정은 사장님 것이라 비밀번호를 받지 않아요. 메타 비즈니스 파트너 권한 같은 공식 위임 방식으로 일해요." },
  { slug: "ad-budget", q: "광고비도 포함인가요?", a: "광고비는 따로예요. 사장님 카드로 플랫폼에 직접 결제하고, 대행료와 섞지 않아요." },
  { slug: "any-industry", q: "우리 업종도 되나요?", a: "업종을 가리지 않아요. 병의원처럼 광고 심의가 필요한 업종은 그 규정에 맞춰 진행해요." },
];

/** 실제 사례 (실제 가게 자료를 받았을 때만 채운다. 비어 있으면 화면에 그 구역이 없다. 지어내지 않는다) */
export type CareCase = { shop: string; industry: string; before: string; after: string; numbers: readonly string[] };
export const CARE_CASES: readonly CareCase[] = [];
