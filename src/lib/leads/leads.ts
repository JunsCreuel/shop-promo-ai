/**
 * 관리 서비스 상담 신청 (공개 사이트 신청서). 순수 값 — 화면 · 서버 · 개인정보처리방침이 같이 쓴다.
 * 신청서는 개인정보처리방침에 항목을 더해 공고한 뒤 LEAD_FROM 부터 받는다 (그 전에는 "준비 중").
 */
/** 상담 갈래: 가게 하나 / 여러 매장 · 본사 */
export type LeadKind = "shop" | "brand";

export const LEAD_ANNOUNCED = "2026-12-08";
export const LEAD_FROM = "2026-12-09";

export const leadOpen = (now: Date, role?: string) =>
  role === "manager" || now.getTime() >= Date.parse(`${LEAD_FROM}T00:00:00+09:00`);

/** 방침에 적는 항목 · 보유 기간 (신청서 칸과 같게) */
export const LEAD_ITEMS = "신청자 이름, 연락처(전화번호), 가게 이름, 업종, 지역, 문의 내용(선택)";
export const LEAD_KEEP =
  "상담을 마친 날부터 1년 (관리 서비스 계약을 하면 계약 기간 동안), 그 전에 지워 달라고 하면 바로";
