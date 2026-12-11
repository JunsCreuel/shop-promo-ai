import "server-only";
import { getClient as claude } from "@/lib/auto/analyze";
import { meterClaude } from "@/lib/auto/costMeter";
import { RESULT_TALK_MODEL } from "@/lib/auto/resultTalk";
import { upcomingDays } from "@/components/auto-banner/agent/firstOffer";
import { PLAN_KINDS, PLAN_MAX_ITEMS, cleanPlan, type PlanItem } from "@/lib/clients/plan";
import type { AppMessage } from "@/lib/clients/app";
import type { Client } from "@/lib/clients/clients";
import { shopFacts } from "./managerTalk";

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["items"],
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["when", "kind", "title", "why"],
        properties: {
          when: { type: "string" },
          kind: { type: "string", enum: [...PLAN_KINDS] },
          title: { type: "string" },
          why: { type: "string" },
        },
      },
    },
  },
};

const RULES = `너는 PROMO 관리 서비스의 "PROMO 매니저"다. 이 가게의 이번 달 홍보 계획을 3~${PLAN_MAX_ITEMS}개 제안한다.
- when: 언제 (예: "12월 15일", "12월 셋째 주"). 오늘 이후 이번 달 안, 날짜 순서.
- kind: ${PLAN_KINDS.join(" · ")} 중 하나. 한 가지에 몰지 않는다.
- title: 무엇을 알리는지 이름꼴 18자 안 (예: "딸기 라떼 출시 포스터", "크리스마스 케이크 예약 안내").
- why: 왜 이때 하는지 한 문장, 해요체 50자 안.
- 사장님이 대화에서 부탁한 것이 있으면 그것부터 넣는다. 다가오는 날 · 업종 · 메뉴에 맞춘다.
- 가게 메뉴에 없는 상품(예: 메뉴에 없는 케이크 · 세트)을 알리는 제안은 사장님이 대화에서 말했을 때만 넣는다. 다가오는 날은 메뉴에 있는 상품이나 가게 자체(영업 안내 · 분위기)로 연결한다.
- 가게 정보와 대화에 없는 가격 · 할인율 · 수치를 지어내지 않는다. 매출 · 방문객이 는다는 약속을 하지 않는다.`;

/** 이번 달 홍보 달력 제안 (한 번 약 2~4원) */
export async function makePlan(
  c: Client,
  talk: readonly AppMessage[],
  now: Date,
): Promise<PlanItem[]> {
  const kst = new Date(now.getTime() + 9 * 3600_000);
  const today = `${kst.getUTCFullYear()}년 ${kst.getUTCMonth() + 1}월 ${kst.getUTCDate()}일`;
  const days = upcomingDays(c.industry, now)
    .map((d) => `${d.month}월 ${d.day}일 ${d.name}${d.what ? ` (어울리는 홍보: ${d.what})` : ""}`)
    .join("\n");
  const said = talk
    .filter((m) => m.who === "owner")
    .slice(-10)
    .map((m) => `- ${m.text}`)
    .join("\n");
  const res = await claude().messages.create({
    model: RESULT_TALK_MODEL,
    max_tokens: 4000,
    system: `${RULES}\n\n# 이 가게\n${shopFacts(c)}`,
    messages: [
      {
        role: "user",
        content: `오늘: ${today}\n\n# 다가오는 날\n${days || "없음"}\n\n# 사장님이 대화에서 한 말\n${said || "없음"}`,
      },
    ],
    output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
  });
  meterClaude(RESULT_TALK_MODEL, res.usage);
  if (res.stop_reason === "max_tokens") console.warn("[app-plan] max_tokens");
  const out = JSON.parse(
    res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(""),
  ) as { items?: unknown };
  return cleanPlan(out.items);
}
