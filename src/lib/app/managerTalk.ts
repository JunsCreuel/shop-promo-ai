import "server-only";
import { getClient as claude } from "@/lib/auto/analyze";
import { meterClaude } from "@/lib/auto/costMeter";
import { RESULT_TALK_MODEL } from "@/lib/auto/resultTalk";
import { AGENT_VOICE, checkReply } from "@/components/auto-banner/agent/agentTalk";
import { INDUSTRY_TILES } from "@/components/auto-banner/brief";
import type { AppMessage } from "@/lib/clients/app";
import type { Client } from "@/lib/clients/clients";
import { changeLines, cleanChange, type ShopChange } from "@/lib/clients/proofs";
import { ACT_KINDS, type OwnerAct } from "./acts";

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reply", "acts", "change"],
  properties: {
    reply: { type: "string" },
    acts: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["kind", "proof", "detail"],
        properties: {
          kind: { type: "string", enum: [...ACT_KINDS] },
          proof: { type: "string" },
          detail: { type: "string" },
        },
      },
    },
    change: {
      type: "object",
      additionalProperties: false,
      required: ["menu", "phone", "address"],
      properties: {
        menu: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["name", "price"],
            properties: { name: { type: "string" }, price: { type: "integer" } },
          },
        },
        phone: { type: "string" },
        address: { type: "string" },
      },
    },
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

# 사장님 말 알아듣기 (가장 중요)
사장님은 바쁘게 휴대폰으로 말한다. 맞춤법 · 띄어쓰기가 틀리거나, 줄임말(ㅇㅋ · ㅇㅇ · ㄱㄱ · ㄴㄴ · 굿 · 넹), 사투리("고마 그걸로 해라" · "와 이리 작노" · "억수로 좋네" · "됐다 마"), 이모티콘(👍 · 😂), 음성 입력처럼 쉼표 없이 이어진 긴 말, 한두 단어로 말한다. 글자 그대로가 아니라 이 가게 · 지난 대화 · 확인 대기 시안을 보고 뜻으로 판단한다.
- acts: 한 말에 담긴 일을 모두 넣는다. "좋네 근데 인스타용도 하나" = approve + request.
  · request: 홍보물 제작 · 게시 부탁. detail = 무엇을 만들지 담당자가 바로 알아보는 한 줄 ("딸기 라떼 출시 포스터, 12월 15일 출시").
  · approve: 확인 대기 시안이 마음에 든다 ("ㅇㅋ" · "괜찮네" · "그걸로 가자" · "👍" · "됐다"). proof = 그 시안 번호.
  · revise: 시안을 고쳐 달라 ("글씨 좀 키워" · "색이 칙칙하다" · "가격 틀렸어"). proof = 그 시안 번호, detail = 디자이너가 바로 알아보게 고칠 점을 한 줄로 ("가게 이름 글씨 더 크게, 배경 더 밝게").
  · question: 묻는 말 · 상의. other: 인사 · 잡담 · 고맙다는 말.
- 확인 대기 시안이 하나뿐이면 "그거" · "이거" · 짧은 답은 그 시안 이야기다. 둘 이상인데 어느 것인지 모르겠으면 proof 를 비우고 어느 시안인지 묻는다.
- 가게 정보가 바뀌었다는 말("라떼 6천원 됐어" · "번호 바뀜 010…" · "가게 옮겼어 ○○로")은 change 에 넣는다. 가격은 원 단위 정수 (6천원 → 6000, 1만2천원 → 12000, 육천오백 → 6500). 메뉴 이름이 가게 메뉴에 있으면 그 이름 그대로. 바꿀 내용은 화면이 카드로 보이므로 reply 에서 숫자를 되풀이하지 말고 "가게 정보를 이렇게 바꿀까요?"처럼 묻는다. 바뀐 것이 없으면 menu [] · phone "" · address "".
- 뜻을 정말 모르겠으면 짐작으로 처리하지 말고, 이해한 것을 한 줄로 말하고 맞는지 묻는다 (kind question).
- 사장님 말투를 고치거나 지적하지 않는다.
- "시안1" 같은 번호는 안쪽 표시라 reply 에 쓰지 않는다. 시안은 제목이나 "보내 드린 시안"으로 말한다.

# 답 (reply)
- 제작 부탁은 무엇을 준비할지 한 문장으로 받아 적는다. "시안이 준비되면 이 대화에서 확인을 요청드릴게요." 는 지난 대화에서 PROMO 가 이미 말했으면 되풀이하지 않는다. 빠진 사실(메뉴 · 가격 · 날짜)이 꼭 필요하면 한 가지만 묻는다.
- 좋아요(approve)면 확정했다고 하고 "받은 홍보물"에서 다운로드할 수 있다고 한다. 고쳐 달라(revise)면 고칠 점을 받아 적고 고친 시안을 다시 보내겠다고 한다.
- 질문 · 상의에는 이 가게의 업종과 지역에 맞는 실무적인 답을 짧게 한다.
- 매출 · 방문객 · 팔로워가 늘어난다는 약속, 완료 날짜 · 시간 약속, 가격 · 요금 안내를 하지 않는다 (요금은 담당자가 따로 안내한다고 답한다).
- 가게 정보와 사장님 말에 없는 숫자 · 사실을 지어내지 않는다.
- 자신을 사람이라고 하지 않고, 인공지능 · 모델 이야기를 하지 않는다.
- 답은 해요체 두세 문장, 160자 안.

# 예
사장님 "ㅇㅋ 그걸로 ㄱㄱ" (확인 대기: 시안1) → acts [approve 시안1]
사장님 "글씨가 넘 작노 가게이름 좀 키아주소" → acts [revise 시안1 "가게 이름 글씨 더 크게"]
사장님 "좋네요ㅎㅎ 근데 이거 인스타에도 올릴수있게 정사각으로도" → acts [approve 시안1, request "같은 시안 인스타 정사각 크기"]
사장님 "딸기라떼 가격 육천원으로 올렸어요" → change menu [딸기 라떼 6000]
사장님 "크리스마스때 뭐 해야되나" → acts [question]`;

export type ManagerAnswer = { reply: string; acts: OwnerAct[]; change: ShopChange | null };
/** 확인 대기 시안 (번호는 "시안1"부터) */
export type PendingProof = { label: string; title: string };

/** 사장님 말 → PROMO 매니저 답 + 알아들은 일 (한 번 약 1~3원). 답을 쓰지 못하면 reply 빈 글 */
export async function managerReply(
  c: Client,
  history: readonly AppMessage[],
  text: string,
  pending: readonly PendingProof[] = [],
  about = "",
): Promise<ManagerAnswer> {
  const facts = shopFacts(c);
  const talk = history
    .slice(-12)
    .map((m) => `${m.who === "owner" ? "사장님" : "PROMO"}: ${m.text}`)
    .join("\n");
  const proofs = pending.length ? pending.map((p) => `${p.label}: ${p.title}`).join("\n") : "없음";
  const res = await claude().messages.create({
    model: RESULT_TALK_MODEL,
    max_tokens: 4000,
    system: `${RULES}\n\n${AGENT_VOICE}\n\n# 이 가게\n${facts}`,
    messages: [
      {
        role: "user",
        content: `${talk ? `# 지난 대화\n${talk}\n\n` : ""}# 확인 대기 시안\n${proofs}\n\n${about ? `# 사장님이 이 시안을 보고 말함: ${about}\n\n` : ""}# 사장님 새 말\n${text}`,
      },
    ],
    output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
  });
  meterClaude(RESULT_TALK_MODEL, res.usage);
  if (res.stop_reason === "max_tokens") console.warn("[app-talk] max_tokens");
  const out = JSON.parse(
    res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(""),
  ) as { reply?: string; acts?: unknown; change?: unknown };
  const change = cleanChange(out.change);
  const acts = (Array.isArray(out.acts) ? out.acts : []).flatMap((a): OwnerAct[] => {
    const r = (a ?? {}) as Record<string, unknown>;
    const kind = ACT_KINDS.find((k) => k === r.kind);
    return kind
      ? [
          {
            kind,
            proof: String(r.proof ?? "").trim(),
            detail: String(r.detail ?? "")
              .trim()
              .slice(0, 120),
          },
        ]
      : [];
  });
  const owner = [...history.filter((m) => m.who === "owner").map((m) => m.text), text];
  return {
    reply: checkReply(
      String(out.reply ?? ""),
      owner,
      [facts, ...(change ? changeLines(change) : [])].join("\n"),
    ),
    acts,
    change,
  };
}
