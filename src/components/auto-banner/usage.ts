import { CREDIT_COST } from "@/lib/credits/plans";

/**
 * 손님 화면 단위 = 이용 횟수 (2026-11-25 팀장 결정, docs/agents/round1/P-003-charges.md 7장 대안 A).
 * 크레딧은 안쪽 계산 단위로만 남고, 손님 화면에는 "새 홍보물 n건" · "· 1회 사용"처럼 횟수로 보인다. 원은 요금제 화면에만.
 * 크레딧이 계정마다 한 통이라 등급 계정의 남은 건수는 어림이다 (대안 B 주문별 장부 전까지, 팀장 결정 8-3).
 */
export type Account = "admin" | "trial" | "paid";

export function accountOf(
  c: { plan: string; unlimited: boolean } | null | undefined,
): Account | null {
  if (!c) return null;
  if (c.unlimited) return "admin";
  return c.plan === "free" ? "trial" : "paid";
}

/**
 * 만들기 위 남은 양: 체험 "무료 체험 1건" / 등급 "새 홍보물 n건" (관리자는 안 보임).
 * trial = CreditStatus.trial — 하루 상한으로 체험을 못 받은 계정("waiting")은 "다 씀" 대신 마감 (P-008, 서버 402 "오늘 무료 체험이 마감됐어요."와 같은 뜻)
 */
export function remainLabel(
  account: Account | null,
  balance: number | null,
  trial?: "granted" | "waiting",
): string | null {
  if (account === null || account === "admin" || balance === null) return null;
  if (account === "trial" && trial === "waiting" && balance < CREDIT_COST.fullTrial)
    return "오늘 무료 체험 마감";
  if (account === "trial")
    return balance >= CREDIT_COST.fullTrial ? "무료 체험 1건" : "무료 체험 사용 완료";
  return `새 홍보물 ${Math.floor(balance / CREDIT_COST.full)}건`;
}

/** 2단계 "만들기" 옆: 무엇이 한 번 줄어드는지 (시장 조사가 같이 돌면 그것도, P-003 M9) */
export function makeUseLabel(account: Account | null, research = false): string | null {
  if (account === null || account === "admin") return null;
  const base = account === "trial" ? "무료 체험 1건" : "새 홍보물 1건";
  return `${base}${research ? " + 시장 조사 1회" : ""} 사용`;
}

/** 버튼 꼬리 "· 수정 1회 사용" (관리자는 붙이지 않음) */
export function usedTail(account: Account | null, what: string): string {
  return account === null || account === "admin" ? "" : ` · ${what} 사용`;
}
