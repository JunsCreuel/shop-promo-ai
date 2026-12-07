import { euro, withJosa } from "@/lib/shop/korean";

/**
 * 만들기 대화에서 묻는 말은 두 꼴뿐 (2026-12-04 대표 "어떤 주제로 제작을 원하시나요? 이걸로" → "아까 적용한 질문 어원으로 통일하라니까").
 * 고르는 것 = asWhat("메뉴") "어떤 메뉴로 제작을 원하시나요?" · 적는 사실 = asWritten("가게 이름") "가게 이름은 어떻게 표기하길 원하시나요?"
 */
export const asWhat = (what: string) => `어떤 ${what}${euro(what)} 제작을 원하시나요?`;
export const asWritten = (label: string) => `${withJosa(label, "은/는")} 어떻게 표기하길 원하시나요?`;

/** "○○을 알려 주시면 반영해 드릴게요" · "○○을 말씀해 주세요" → asWritten("○○") (2026-12-07 대표: 지시문을 어기고 새는 꼴을 답에서 고침) */
const TELL = /([^\s.?!\n][^.?!\n]*?)\s*(?:을|를)\s*(?:알려|말씀해|적어)\s*주(?:시면|세요|시겠어요)[^.?!\n]*[.?!]?/g;
export const asAsk = (reply: string) => reply.replace(TELL, (_, what: string) => asWritten(what.trim()));
