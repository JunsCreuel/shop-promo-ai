/**
 * /api/auto/full 이 422(글자 검사 탈락)나 오류를 돌려줄 때 남기는 한 줄 (P-018, 2026-11-28 대표 할 일 → 팀장 배정).
 * 종류 · 개수 · 시도 횟수 · 외부 API 응답 코드 · 환불이 실제로 됐는지만 — 사장님이 적은 글 · 읽은 글 · 전화 · 주소 · 가게 이름 · 이메일 · 키 같은
 * 값은 넣지 않는다 (검사 줄은 값을 품고 있어 종류로만 바꾼다). 사용자는 uid 앞 6자.
 */
export type FailLogInput = {
  stage: "text_check" | "error";
  uid?: string | null;
  look: string;
  aspect?: string;
  revise: boolean;
  tries?: number;
  checked?: boolean;
  missing?: readonly string[];
  extraNumbers?: readonly string[];
  priceIssues?: readonly string[];
  readError?: string;
  err?: unknown;
  refunded: boolean | null;
  refund?: { credits: number; ticket: boolean } | null;
};

/** 검사 줄 하나 → 종류 이름 (값은 버림). lib/auto/fullRender.ts priceProblems · repeatProblems · strayLines.ts 의 말과 맞춘다 */
export function issueKind(line: string): string {
  if (line.startsWith("판매가") && line.includes("줄이 그어짐")) return "price_struck";
  if (line.startsWith("판매가") && /번 나옴/.test(line)) return "price_repeat";
  if (line.startsWith("정가")) return "was_no_strike";
  if (line.includes("(넣지 않은 문구)")) return "repeat_unasked";
  if (/번 나옴/.test(line)) return "repeat";
  if (line.startsWith("엉터리 줄")) return "stray_garbled";
  if (line.startsWith("넣지 않은 정보")) return "stray_fact";
  if (line.startsWith("지어 넣은 문구")) return "stray_filler";
  if (line.includes("검사하지 못함")) return "stray_unchecked";
  return "other";
}

/** 외부 API 응답 코드: 숫자 상태(fal·Claude SDK 의 status)와 오류 종류 이름만 */
function apiOf(err: unknown): { api?: string; status?: number | string } {
  if (!err || typeof err !== "object") return {};
  const e = err as { status?: unknown; code?: unknown; constructor?: { name?: unknown } };
  const name = typeof e.constructor?.name === "string" ? e.constructor.name : undefined;
  const status =
    typeof e.status === "number"
      ? e.status
      : typeof e.code === "string" && /^[a-z_]{3,30}$/.test(e.code)
        ? e.code
        : undefined;
  return { ...(name ? { api: name } : {}), ...(status !== undefined ? { status } : {}) };
}

export function failLog(i: FailLogInput): Record<string, unknown> {
  const kinds: Record<string, number> = {};
  for (const p of i.priceIssues ?? []) kinds[issueKind(p)] = (kinds[issueKind(p)] ?? 0) + 1;
  const readCode = i.readError ? (/\b([45]\d\d)\b/.exec(i.readError)?.[1] ?? "fail") : undefined;
  return {
    stage: i.stage,
    user: i.uid ? i.uid.slice(0, 6) : null,
    look: i.look,
    ...(i.aspect ? { aspect: i.aspect } : {}),
    revise: i.revise,
    ...(i.tries !== undefined ? { tries: i.tries } : {}),
    ...(i.checked !== undefined ? { checked: i.checked } : {}),
    ...(i.missing ? { missing: i.missing.length } : {}),
    ...(i.extraNumbers ? { extraNumbers: i.extraNumbers.length } : {}),
    ...(i.priceIssues ? { issues: kinds } : {}),
    ...(readCode ? { read: readCode } : {}),
    ...apiOf(i.err),
    refunded: i.refunded,
    ...(i.refund ? { refundCredits: i.refund.credits, refundTicket: i.refund.ticket } : {}),
  };
}
