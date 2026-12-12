import type { ChangeState, ShopChange } from "./proofs";

/**
 * 사장님 앱 ( /app ) — 관리 서비스 가게의 사장님이 PROMO 매니저와 대화하고 홍보물을 받는 곳. 순수 값 (화면 · 서버 · 개인정보처리방침이 같이 씀).
 * 대화는 서버에 남는다 → 개인정보처리방침에 항목을 더해 공고한 뒤 APP_FROM 부터 사장님에게 연다 (관리자는 바로).
 */
export const APP_ANNOUNCED = "2026-12-09";
export const APP_FROM = "2026-12-10";
export const appOpen = (now: Date, role?: string) => role === "manager" || now.getTime() >= Date.parse(`${APP_FROM}T00:00:00+09:00`);

/** 사장님이 앱에서 직접 가게를 등록 (담당자 연결 코드 없이). 개인정보처리방침 공고 뒤 REG_FROM 부터 */
export const REG_ANNOUNCED = "2026-12-09";
export const REG_FROM = "2026-12-16";
export const regOpen = (now: Date) => now.getTime() >= Date.parse(`${REG_FROM}T00:00:00+09:00`);
/**
 * 사이트에서 가게 등록 (구글 로그인 손님 — 가게 정보 · 사진 먼저 → 관리 서비스 안내 · 상담).
 * 개인정보처리방침에 항목(WEB_REG_ITEMS)을 더해 공고한 뒤 연다. 공고 전에는 날짜가 비어 있어 관리자만 쓸 수 있다.
 */
export const WEB_REG_ANNOUNCED = "";
export const WEB_REG_FROM = "";
export const webRegOpen = (now: Date, role?: string) => role === "manager" || (Boolean(WEB_REG_FROM) && now.getTime() >= Date.parse(`${WEB_REG_FROM}T00:00:00+09:00`));
export const WEB_REG_KEEP = "탈퇴할 때까지 (관리 서비스 계약을 맺은 뒤에는 계약이 끝난 날부터 1년)";
export const WEB_REG_ITEMS = "가게 이름, 업종, 지역, 전화번호 · 메뉴 · 가격 · 대표 색(선택), 가게 사진 · 로고(선택)";
export const REG_ITEMS = "가게 이름, 업종, 지역, 전화번호(선택), 메뉴·가격(선택)";
/** 사장님이 앱에서 보낸 사진 (대화 · 홍보물 만들어 보기). 가게 등록과 같은 공고 · 시행일 (그 전에는 서버가 받지 않음) */
export const PHOTO_ITEMS = "사장님이 앱에서 보낸 사진(메뉴 · 가게 · 상품 사진, 사람이 찍힌 사진 포함 가능)";
export const REG_KEEP = "앱에서 탈퇴하기를 누르면 바로 (관리 서비스 계약을 맺은 뒤에는 계약이 끝난 날부터 1년)";

export const APP_ITEMS = "가게 정보(가게 이름, 업종, 지역, 연락처, 주소, 메뉴·가격), 사장님과 PROMO 매니저가 주고받은 대화, 홍보 요청과 승인 기록";
export const APP_KEEP = "관리 서비스 계약이 끝난 날부터 1년, 그 전에 지워 달라고 하면 바로";

/** owner = 사장님 · promo = PROMO 매니저(자동 답) · staff = PROMO 담당자가 직접 쓴 답 */
export type AppWho = "owner" | "promo" | "staff";
export type AppMessage = {
  id: string;
  who: AppWho;
  text: string;
  at: string;
  ask: boolean;
  /** 담당자가 볼 할 일 (알아들은 제작 · 수정 부탁을 한 줄로) */
  work?: string[];
  /** 이 말에 붙은 시안 카드 */
  proof?: string;
  /** 알아들은 가게 정보 바꾸기 (사장님이 눌러야 반영) */
  change?: ShopChange;
  changeState?: ChangeState;
  /** 이 답 아래에 "홍보물 만들어 보기" 버튼 (제작 부탁을 알아들었을 때) */
  offer?: "brief";
  /** 그 버튼이 이 홍보 달력 제안을 들고 시작 */
  plan?: string;
  /** 사장님이 보낸 사진 (가게 자료 id, clients/{id}/assets) */
  photo?: string;
  /** 새 두뇌(PROMO_AGENT)가 하기 전에 사장님 확인을 받는 일 (예 · 아니오 카드) */
  actions?: AgentCard[];
  /** 관리자 시험으로 그린 시안 그림 열쇠 (/api/app/agent/draft/{열쇠}, 관리자만 볼 수 있음) */
  draft?: string;
};
/** 확인 카드 하나: id = 두뇌 확인 기록(agentActions) id, title = 할 일 한 줄 */
export type AgentCard = { id: string; title: string; state: ChangeState };
export const APP_MSG_MAX = 500;
export const INVITE_CODE = /^[A-Za-z0-9_-]{16}$/;
export const APP_NAME = "PROMO 매니저";
