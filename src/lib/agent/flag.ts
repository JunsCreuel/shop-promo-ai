/**
 * 새 에이전트 두뇌 켜기 스위치 (환경 변수 PROMO_AGENT).
 * - 비어 있거나 "off": 꺼짐 (기본). 새 주소는 404 를 돌려주고 지금 화면 · 대화는 그대로.
 * - "manager": 관리자 계정만 (웹 /app 미리 보기로 시험).
 * - "on": 사장님 앱까지.
 * 매일 먼저 제안하기(/api/cron/agent-daily)는 "on" 일 때만 돈다.
 */
export type AgentMode = "off" | "manager" | "on";

export function agentMode(raw: string | undefined = process.env.PROMO_AGENT): AgentMode {
  const v = (raw ?? "").trim().toLowerCase();
  return v === "on" || v === "manager" ? v : "off";
}

/** 이 사람이 새 두뇌를 쓸 수 있는지 */
export function agentAllowed(role: string, mode: AgentMode = agentMode()): boolean {
  if (mode === "on") return true;
  if (mode === "manager") return role === "manager";
  return false;
}
