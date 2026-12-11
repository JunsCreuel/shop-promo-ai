import { euro, withJosa } from "@/lib/shop/korean";

/**
 * 만들기 대화에서 묻는 말은 두 꼴뿐 (2026-12-04 대표 "어떤 주제로 제작을 원하시나요? 이걸로" → "아까 적용한 질문 어원으로 통일하라니까").
 * 고르는 것 = asWhat("메뉴") "어떤 메뉴로 제작을 원하시나요?" · 적는 사실 = asWritten("가게 이름") "가게 이름은 어떻게 표기하길 원하시나요?"
 */
export const asWhat = (what: string) => `어떤 ${what}${euro(what)} 제작을 원하시나요?`;
export const asWritten = (label: string) =>
  `${withJosa(label, "은/는")} 어떻게 표기하길 원하시나요?`;

/** "○○을 알려 주시면 반영해 드릴게요" · "○○을 말씀해 주세요" → asWritten("○○") (2026-12-07 대표: 지시문을 어기고 새는 꼴을 답에서 고침) */
const TELL =
  /([^\s.?!\n][^.?!\n]*?)\s*(?:을|를)\s*(?:알려|말씀해|적어)\s*주(?:시면|세요|시겠어요)[^.?!\n]*[.?!]?/g;
export const asAsk = (reply: string) =>
  reply.replace(TELL, (_, what: string) => asWritten(what.trim()));

/** 묻는 말의 뜻 낱말 (두 꼴에 늘 붙는 말은 뺌) */
const ASK_WORDS = new Set(["어떤", "어떻게", "표기하길", "원하시나요", "제작을"]);
const askWords = (t: string) =>
  t
    .replace(/[?.!,·"'“”]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !ASK_WORDS.has(w));
const sameAsk = (a: string, b: string) => {
  const x = askWords(a);
  const y = new Set(askWords(b));
  return x.length > 0 && x.filter((w) => y.has(w)).length / x.length >= 0.6;
};
/** 앞에서 이미 물은 것을 다시 묻는 문장은 뺀다 (2026-12-07 대표 "되풀이 질문도 고쳐줘": 답하지 않고 다른 부탁을 했는데 고칠 때마다 같은 질문). 다 빠지면 그대로 */
export function noRepeatAsk(reply: string, before: readonly string[]): string {
  const asked = before.flatMap((t) => t.match(/[^.?!\n]+\?/g) ?? []);
  const kept = (reply.match(/[^.?!\n]+[.?!]?/g) ?? []).filter(
    (s) => !(s.trim().endsWith("?") && asked.some((q) => sameAsk(s, q))),
  );
  const out = kept.join("").trim();
  return out || reply;
}
