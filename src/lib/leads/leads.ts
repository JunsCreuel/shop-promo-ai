/**
 * 관리 서비스 상담 신청 (공개 사이트 신청서). 순수 값 — 화면 · 서버 · 개인정보처리방침이 같이 쓴다.
 * 신청서는 개인정보처리방침에 항목을 더해 공고한 뒤 LEAD_FROM 부터 받는다 (그 전에는 "준비 중").
 */
/** 상담 갈래: 가게 하나 / 여러 매장 · 본사 */
export type LeadKind = "shop" | "brand";

export const LEAD_ANNOUNCED = "2026-12-08";
export const LEAD_FROM = "2026-12-09";

export const leadOpen = (now: Date, role?: string) => role === "manager" || now.getTime() >= Date.parse(`${LEAD_FROM}T00:00:00+09:00`);

/**
 * 원하는 홍보 채널 칸: 방침에 항목을 더해 공고한 뒤 LEAD_CHANNEL_FROM 부터 받는다.
 * 그 전에는 신청서에 칸이 없고 서버도 값을 버린다 (관리자는 미리 봄).
 */
export const LEAD_CHANNEL_ANNOUNCED = "2026-12-16";
export const LEAD_CHANNEL_FROM = "2026-12-23";
export const leadChannelOpen = (now: Date, role?: string) => role === "manager" || now.getTime() >= Date.parse(`${LEAD_CHANNEL_FROM}T00:00:00+09:00`);

/** 신청서 업종 칸 (매장 → 온라인 쇼핑몰 → 기업, 마지막은 기타). 통계도 이 값으로 센다. 예전 신청에 남은 값은 그대로 보인다 */
export const LEAD_INDUSTRIES = ["음식점", "카페 · 디저트", "미용 · 뷰티", "헬스 · 운동", "학원 · 교육", "병의원", "소매 · 판매", "온라인 쇼핑몰", "기업 · 기관", "기타"] as const;
/** 신청서 원하는 채널 칸 (여러 개 고름) */
export const LEAD_CHANNELS = ["인스타그램", "스레드", "포스터 · 인쇄물", "온라인 배너", "행사 안내물", "아직 모르겠어요"] as const;

/** 접수 상태: 신규 → 연락함 → 계약 / 보류 */
export const LEAD_STATUSES = [
  { id: "new", label: "신규" },
  { id: "contacted", label: "연락함" },
  { id: "won", label: "계약" },
  { id: "hold", label: "보류" },
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number]["id"];
export const isLeadStatus = (v: unknown): v is LeadStatus => LEAD_STATUSES.some((s) => s.id === v);
/**
 * 보관 기한을 세기 시작하는 상태 (상담을 마친 것). 신규는 아직 상담 전, 계약은 계약 기간 동안 보관이라 세지 않는다.
 */
export const leadClosed = (s: LeadStatus) => s === "contacted" || s === "hold";

/** 방침에 적는 항목 · 보유 기간 (신청서 칸과 같게) */
export const LEAD_ITEMS = "신청자 이름, 연락처(전화번호), 가게 이름, 업종, 지역, 문의 내용(선택)";
/** LEAD_CHANNEL_FROM 부터 더 받는 항목 */
export const LEAD_CHANNEL_ITEM = "원하는 홍보 채널(선택)";
export const LEAD_KEEP = "상담을 마친 날부터 1년 (관리 서비스 계약을 하면 계약 기간 동안), 그 전에 지워 달라고 하면 바로";
/** 첫 화면 신청서 동의 칸 아래 고지 (항목 · 목적 · 보유 기간 · 거부할 권리). 뜻은 방침의 LEAD_KEEP 과 같게, 값은 문장으로 끝내지 않는다 */
export function leadNotice(channels: boolean): readonly { label: string; value: string }[] {
  return [
    { label: "수집 항목", value: `상호 또는 회사명, 연락처, 업종${channels ? ", 원하는 채널(선택)" : ""}` },
    { label: "이용 목적", value: "상담 연락" },
    { label: "보유 기간", value: "상담 종료 후 1년 (계약하면 계약 기간), 삭제 요청 시 바로 삭제" },
    { label: "동의 거부", value: "가능 (거부 시 신청 불가)" },
  ];
}
