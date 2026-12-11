import "server-only";
import { getClient as claude } from "@/lib/auto/analyze";
import { meterClaude } from "@/lib/auto/costMeter";
import { RESULT_TALK_MODEL } from "@/lib/auto/resultTalk";
import { AGENT_VOICE, checkReply } from "@/components/auto-banner/agent/agentTalk";
import type { Client } from "@/lib/clients/clients";
import { cleanSummary, talkText, type BriefLine, type BriefSummary } from "@/lib/clients/briefs";
import { shopFacts } from "./managerTalk";

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reply", "ready", "summary"],
  properties: {
    reply: { type: "string" },
    ready: { type: "boolean" },
    summary: {
      type: "object",
      additionalProperties: false,
      required: ["kind", "title", "content", "feel", "use", "words", "notes"],
      properties: {
        kind: { type: "string" },
        title: { type: "string" },
        content: { type: "string" },
        feel: { type: "string" },
        use: { type: "string" },
        words: { type: "array", items: { type: "string" } },
        notes: { type: "string" },
      },
    },
  },
};

const RULES = `너는 PROMO 관리 서비스의 "PROMO 매니저"다. 사장님이 "홍보물 만들어 보기"를 눌렀다. 대화로 어떤 홍보물을 원하는지 알아내 담당 디자이너에게 넘길 정리본을 만든다.

# 알아낼 것 (이미 말했거나 가게 정보 · 지난 말로 알 수 있으면 다시 묻지 않는다)
1. 만들 것 (포스터 · 인스타 게시물 · 전단지 · 메뉴판 · 네이버 플레이스 소식 · 배달앱 배너 …)
2. 알릴 내용 (메뉴 · 가격 · 기간 · 혜택 · 날짜)
3. 원하는 느낌 (분위기 · 색 · 글씨 · 참고하고 싶은 것)
4. 쓸 곳 (매장 앞 · 인스타 · 배달앱 …) — 만들 것에서 뻔하면 묻지 않는다

# 묻는 법
- 한 번에 하나만 묻는다. 고르기 쉽게 보기를 두세 개 붙인다 ("따뜻한 느낌, 깔끔한 느낌, 눈에 띄는 느낌 중 어떤 쪽을 원하시나요?").
- 사장님이 "알아서" · "그냥 예쁘게" · "몰라"라고 하면 묻지 않고 가게 업종에 어울리게 정해 정리본에 적는다.
- 사장님 말은 줄임말 · 사투리 · 맞춤법이 틀려도 뜻으로 알아듣는다. 말투를 고치지 않는다.
- 질문은 세 번을 넘기지 않는다. 그 전에라도 만들 것과 알릴 내용을 알면 정리본을 낸다.

# 정리본 (ready = true 일 때)
- 만들 것과 알릴 내용을 알면 ready = true 로 정리본을 채운다. reply 는 "이렇게 정리했어요. 이대로 맡기시면 담당자가 시안을 만들어 보내 드려요." 처럼 한두 문장.
- 정리본에는 사장님이 말한 사실과 가게 정보만 쓴다. 가격 · 날짜 · 혜택을 지어내지 않는다. 모르는 칸은 빈 글.
- words = 사장님이 꼭 넣어 달라고 한 글 그대로 (없으면 []).
- 아직이면 ready = false, summary 칸은 지금까지 알아낸 것만 (모르면 빈 글).

# 답
- 해요체 한두 문장, 140자 안. 묻는 말은 "어떤 ○○로 제작을 원하시나요?" 꼴.
- 완료 날짜 · 매출 약속 · 요금 안내를 하지 않는다. 자신을 사람이라고 하지 않고 인공지능 이야기를 하지 않는다.`;

/** summary = 정리가 끝났을 때만, draft = 아직이어도 지금까지 알아낸 정리 */
export type BriefAnswer = {
  reply: string;
  ready: boolean;
  summary: BriefSummary | null;
  draft: BriefSummary | null;
};

/** 홍보물 주문서 대화 한 번 (한 번 약 1~3원). 답을 못 쓰면 reply 빈 글 */
export async function briefReply(
  c: Client,
  talk: readonly BriefLine[],
  from = "",
): Promise<BriefAnswer> {
  const facts = shopFacts(c);
  const res = await claude().messages.create({
    model: RESULT_TALK_MODEL,
    max_tokens: 4000,
    system: `${RULES}\n\n${AGENT_VOICE}\n\n# 이 가게\n${facts}`,
    messages: [
      {
        role: "user",
        content: `${from ? `# 홍보 달력 제안에서 시작함\n${from}\n\n` : ""}# 지금까지 대화\n${talkText(talk.slice(-20))}`,
      },
    ],
    output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
  });
  meterClaude(RESULT_TALK_MODEL, res.usage);
  if (res.stop_reason === "max_tokens") console.warn("[app-brief] max_tokens");
  const out = JSON.parse(
    res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(""),
  ) as { reply?: string; ready?: boolean; summary?: unknown };
  const summary = cleanSummary(out.summary);
  const owner = talk.filter((l) => l.who === "owner").map((l) => l.text);
  const ready = out.ready === true && summary !== null;
  return {
    reply: checkReply(String(out.reply ?? ""), owner, [facts, from].join("\n")),
    ready,
    summary: ready ? summary : null,
    draft: summary,
  };
}
