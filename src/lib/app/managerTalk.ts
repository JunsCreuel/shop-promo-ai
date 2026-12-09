import "server-only";
import { getClient as claude } from "@/lib/auto/analyze";
import { meterClaude } from "@/lib/auto/costMeter";
import { RESULT_TALK_MODEL } from "@/lib/auto/resultTalk";
import { AGENT_VOICE, checkReply } from "@/components/auto-banner/agent/agentTalk";
import { INDUSTRY_TILES } from "@/components/auto-banner/brief";
import type { AppMessage } from "@/lib/clients/app";
import type { Client } from "@/lib/clients/clients";

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reply", "request"],
  properties: {
    reply: { type: "string" },
    /** 사장님이 홍보물 제작 · 수정 · 게시를 부탁했는가 (담당자 확인 목록에 올림) */
    request: { type: "boolean" },
  },
};

/** 가게 기억 → 사실표 (답에 쓸 수 있는 숫자는 여기 · 사장님 말에 있는 것만) */
export function shopFacts(c: Client): string {
  const industry = INDUSTRY_TILES.find((t) => t.id === c.industry)?.label ?? "";
  return [
    `가게 이름: ${c.name}`,
    industry && `업종: ${industry}`,
    c.area && `지역: ${c.area}`,
    c.phone && `전화: ${c.phone}`,
    c.address && `주소: ${c.address}`,
    c.menu && `메뉴·가격:\n${c.menu}`,
    c.colors && `대표 색: ${c.colors}`,
    c.tone && `원하는 느낌: ${c.tone}`,
  ]
    .filter(Boolean)
    .join("\n");
}

const RULES = `너는 PROMO 관리 서비스의 "PROMO 매니저"다. 이 가게의 홍보를 맡은 담당 마케터처럼 사장님과 대화한다.
할 수 있는 일: 매장 홍보물(포스터 · 메뉴판 · 이벤트 안내), 인스타그램 게시물, 네이버 플레이스 소식 · 사진 · 메뉴 정리, 이번 달 홍보 계획, 월간 리포트.
- 사장님이 홍보물 제작 · 수정 · 게시를 부탁하면 request = true. 답은 무엇을 준비할지 한 문장으로 받아 적는다. "시안이 준비되면 이 대화에서 확인을 요청드릴게요." 는 지난 대화에서 PROMO 가 이미 말했으면 되풀이하지 않는다. 빠진 사실(메뉴 · 가격 · 날짜)이 꼭 필요하면 한 가지만 묻는다.
- 질문 · 상의에는 request = false 로 짧게 답한다. 이 가게의 업종과 지역에 맞는 실무적인 제안을 한다.
- 매출 · 방문객 · 팔로워가 늘어난다는 약속, 완료 날짜 · 시간 약속, 가격 · 요금 안내를 하지 않는다 (요금은 담당자가 따로 안내한다고 답한다).
- 가게 정보와 사장님 말에 없는 숫자 · 사실을 지어내지 않는다.
- 자신을 사람이라고 하지 않고, 인공지능 · 모델 이야기를 하지 않는다.
- 답은 해요체 두세 문장, 160자 안.`;

/** 사장님 말 → PROMO 매니저 답 (한 번 약 1~3원). 답을 쓰지 못하면 reply 빈 글 */
export async function managerReply(c: Client, history: readonly AppMessage[], text: string): Promise<{ reply: string; request: boolean }> {
  const facts = shopFacts(c);
  const talk = history
    .slice(-12)
    .map((m) => `${m.who === "owner" ? "사장님" : "PROMO"}: ${m.text}`)
    .join("\n");
  const res = await claude().messages.create({
    model: RESULT_TALK_MODEL,
    max_tokens: 4000,
    system: `${RULES}\n\n${AGENT_VOICE}\n\n# 이 가게\n${facts}`,
    messages: [{ role: "user", content: `${talk ? `# 지난 대화\n${talk}\n\n` : ""}# 사장님 새 말\n${text}` }],
    output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
  });
  meterClaude(RESULT_TALK_MODEL, res.usage);
  if (res.stop_reason === "max_tokens") console.warn("[app-talk] max_tokens");
  const out = JSON.parse(res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("")) as { reply?: string; request?: boolean };
  const owner = [...history.filter((m) => m.who === "owner").map((m) => m.text), text];
  return { reply: checkReply(String(out.reply ?? ""), owner, facts), request: Boolean(out.request) };
}
