import { HOOK_FRAMES, INFO_LABEL, POST_FIRST, POST_TAGS, REEL_KINDS, industryRule, type InfoKey } from "./refs";
import type { ReelOrder } from "./plan";

const KIND_RULE = {
  compare: "장면마다 label 에 구간 이름표(10자 안, 예: 1일차 · 기본 코스)를 쓰고 caption 에는 그 구간의 다른 점 한 가지만 짧게 쓴다.",
  info: "title 은 질문이나 약속이고, caption 은 그 답을 한 장면에 사실 하나씩 쓴다. 마지막 장면에서 답이 끝나야 한다. label 은 빈 글.",
  process: "caption 은 그 장면에서 하는 일을 순서대로 짧게 쓴다(예: 반죽 밀기). 마지막 장면은 완성된 모습. label 은 빈 글.",
} as const;

/** 릴스 구성을 글 AI 에게 맡기는 지시문 */
export function reelAsk(order: ReelOrder): string {
  const rule = industryRule(order.industry);
  const info = (Object.entries(order.info) as [InfoKey, string][]).filter(([, v]) => v?.trim()).map(([k, v]) => `${INFO_LABEL[k]}: ${v.trim()}`);
  return `동네 가게가 올릴 세로 릴스의 화면 글과 인스타 글을 씁니다. 사진 · 영상은 이미 정해져 있고 순서를 바꾸지 않습니다.

[가게]
업종: ${rule.label}
가게 이름: ${order.shop}
알릴 내용: ${order.notice}
${info.length ? `가게 정보\n${info.join("\n")}` : "가게 정보: 없음"}

[장면 ${order.shots.length}개 · 찍힌 것]
${order.shots.map((s, i) => `${i + 1}. ${s.trim() || "(설명 없음)"}`).join("\n")}

[틀: ${REEL_KINDS[order.kind].label}]
${KIND_RULE[order.kind]}
제목 짜임 본보기 (빈칸의 순서와 길이만 참고하고 낱말은 새로 쓴다):
${HOOK_FRAMES[order.kind].map((f) => `- ${f}`).join("\n")}

[쓰는 법]
- title: 영상 내내 위에 떠 있는 제목. 20자 안, 이름꼴이나 질문. 무엇을 보게 될지 바로 알 수 있게. 꼭 눈에 띄어야 할 낱말 하나를 *별표*로 감싼다.
- caption: 한 장면 15자 안팎, 30자를 넘지 않는다. 문장 끝 마침표를 쓰지 않는다. 중요한 낱말은 *별표*로 감쌀 수 있다.
- ending: 끝 장면에서 가게 이름 아래 들어갈 한 줄 (20자 안). 가게 정보에 있는 것만. 없으면 빈 글.
- first: 인스타 글 첫 줄. ${POST_FIRST.min}~${POST_FIRST.max}자. 제목과 똑같은 문장을 되풀이하지 않는다.
- body: 인스타 글 본문, 줄마다 한 문장. 가게 정보 줄까지 합친 전체 길이가 약 ${rule.chars}자를 넘지 않게. 해요체.
- tags: 해시태그 낱말 ${POST_TAGS}개 (# 없이). 가게 이름과 업종, 알릴 내용에 나온 낱말.

[하지 않는 것]
- 적혀 있지 않은 가격 · 날짜 · 횟수 · 수상 · 손님 반응 · 원산지 · 효과를 지어내지 않는다.
- "최고 · 1등 · 무조건 · 100%" 같은 단정과 다른 가게를 깎아내리는 말을 쓰지 않는다.
- 댓글이나 DM 을 남기라고 하지 않는다.${rule.medical ? "\n- 치료 · 시술 효과 보장, 전후 비교, 후기, 할인 유인을 쓰지 않는다." : ""}`;
}

export const REEL_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "scenes", "ending", "first", "body", "tags"],
  properties: {
    title: { type: "string" },
    scenes: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["label", "caption"], properties: { label: { type: "string" }, caption: { type: "string" } } },
    },
    ending: { type: "string" },
    first: { type: "string" },
    body: { type: "array", items: { type: "string" } },
    tags: { type: "array", items: { type: "string" } },
  },
};
