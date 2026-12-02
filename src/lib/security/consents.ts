/**
 * 가입 동의 항목과 문서 버전 (순수 — 화면과 서버가 같이 쓴다).
 *
 * 약관·개인정보처리방침 내용을 바꾸면 버전(날짜)을 올린다.
 * 동의 기록에는 "어느 버전에 언제 동의했는지"가 남는다 (src/lib/security/consentStore.ts).
 */

export const CONSENT_VERSIONS = {
  /** 이용약관 (src/app/(legal)/terms) — 2026-12-10 전면 개정 (예전 2026-11-24 초안) */
  terms: "2026-12-10",
  /** 개인정보 수집·이용 동의 / 개인정보처리방침 (src/app/(legal)/privacy) — 2026-12-10 전면 개정 (예전 2026-11-24 초안) */
  privacy: "2026-12-10",
  /** 마케팅 정보 수신 동의 (선택) */
  marketing: "2026-10-16",
} as const;

/** 약관 · 방침을 화면에 올린 날 (시행 7일 전 공고 — 이용약관 제3조 · 개인정보처리방침 마지막 조) */
export const LEGAL_ANNOUNCED = { terms: "2026-12-03", privacy: "2026-12-03" } as const;

export type ConsentKind = keyof typeof CONSENT_VERSIONS;

export const CONSENT_LABELS: Record<ConsentKind, string> = {
  terms: "이용약관 동의",
  privacy: "개인정보 수집·이용 동의",
  marketing: "마케팅 정보 수신 동의",
};

/** 꼭 동의해야 가입할 수 있는 항목 */
export const REQUIRED_CONSENTS: ConsentKind[] = ["terms", "privacy"];
