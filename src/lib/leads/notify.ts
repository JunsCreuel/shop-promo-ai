import "server-only";

/**
 * 새 상담 신청을 담당자에게 바로 알린다. 환경 변수 LEAD_NOTIFY_WEBHOOK(https 주소, 슬랙 · 디스코드 같은 받는 웹훅)이 있을 때만 보낸다.
 * 알림에는 건수와 업종만 넣는다 — 가게 이름 · 연락처는 보내지 않고 관리자 화면에서만 본다.
 * 알림이 실패해도 신청 저장은 그대로다 (3초 넘으면 그만둠).
 */
export async function notifyLead(industry: string): Promise<void> {
  const url = process.env.LEAD_NOTIFY_WEBHOOK?.trim();
  if (!url || !url.startsWith("https://")) return;
  const text = `PROMO 새 상담 신청 1건${industry ? ` · ${industry}` : ""}. 관리자 화면 "상담 신청"에서 확인해 주세요.`;
  try {
    // text = 슬랙 꼴, content = 디스코드 꼴 (모르는 칸은 서로 무시한다)
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, content: text }), signal: AbortSignal.timeout(3000) });
    if (!res.ok) console.error("[leads] 알림 실패", res.status);
  } catch (e) {
    console.error("[leads] 알림 실패", e instanceof Error ? e.name : "");
  }
}
