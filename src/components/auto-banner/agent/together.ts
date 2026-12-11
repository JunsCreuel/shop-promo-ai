import { spokenAmounts, type Understood } from "./understandCheck";
import { normalizeAnswer, type AutoPlan } from "./autoFill";
import { turnFilled, type ChatState, type Turn } from "./chatFlow";
import { carryFrom } from "./carryOver";
import { asWritten } from "./asks";
import { withJosa } from "@/lib/shop/korean";

/**
 * 한 줄이면 끝까지 — 빠진 것은 한 번에 묻는다 (2026-12-04 대표 "요런 에이전트 느낌" → "1번부터 진행해").
 * 예전엔 칸마다 질문이 하나씩 나와 주문서 같았다. 아는 것은 PROMO 가 채우고, 빠진 글 칸이 둘 이상이면 질문 하나로 묶는다.
 * 묶어 물은 뒤에는 꼭 있어야 하는 것만 다시 묻고(한 개면 예전 질문 그대로), 없어도 되는 것은 비워 둔다.
 */
export type Need = { label: string; example: string };

const example = (placeholder: string) => placeholder.replace(/^예\)\s*/, "").split("\n")[0];

/** 묶어 물을 수 있는 글 차례의 이름 · 예 (고르는 차례 · 사진 · 조건은 묶지 않음) */
function needOfTurn(t: Turn, s: ChatState): Need | null {
  if ("extra" in t)
    return {
      label: t.extra.label.replace(/\s*\(.*\)$/, ""),
      example: example(t.extra.placeholder),
    };
  switch (t.id) {
    case "price":
      return { label: "원래 가격", example: "9,000원" };
    case "name":
      return { label: s.personal ? "이름" : "가게 이름", example: s.web ? "니트공방" : "온기국밥" };
    case "item":
      return { label: "파는 상품", example: "겨울 니트" };
    case "benefit":
      return { label: "혜택", example: "20% 할인" };
    case "period":
      return { label: "기간", example: "12월 1일~7일" };
    default:
      return null;
  }
}

const KIND_LABEL = {
  price: "가격",
  date: "날짜",
  percent: "할인율",
  people: "인원",
  benefit: "혜택",
} as const;

/** 지금 빠진 글 칸들 (plan = 부탁 글의 틀에서 아직 모르는 사실) */
export function needsNow(
  turns: readonly Turn[],
  s: ChatState,
  plan: AutoPlan | null,
  answers: Readonly<Record<string, string>>,
): Need[] {
  const open = turns.filter((t) => !turnFilled(t, s));
  // 틀의 날짜 · 인원 빈칸은 같은 뜻의 상황 칸(오픈 날짜 · 인원)이 있으면 그 칸으로만 묻는다
  const asksDate = open.some((t) => "extra" in t && t.extra.date);
  const asksPeople = open.some((t) => "extra" in t && t.extra.key === "people");
  const blanks = (plan?.parts ?? []).flatMap((x) => (typeof x === "string" ? [] : [x.blank]));
  const out: Need[] = [];
  (plan?.asks ?? []).forEach((a, i) => {
    if (a.optional || a.id in answers) return;
    if ((a.kind === "date" && asksDate) || (a.kind === "people" && asksPeople)) return;
    out.push({
      label:
        a.kind in KIND_LABEL
          ? KIND_LABEL[a.kind as keyof typeof KIND_LABEL]
          : (blanks[i] ?? "메뉴 이름"),
      example: normalizeAnswer(a.kind, a.placeholder, example(a.placeholder)),
    });
  });
  for (const t of open) {
    const n = needOfTurn(t, s);
    if (n) out.push(n);
  }
  return out.filter((n, i) => out.findIndex((x) => x.label === n.label) === i);
}

/** "가격과 예약 마감은 어떻게 표기하길 원하시나요?" */
export function askTogether(needs: readonly Need[]): string {
  const labels = needs.map((n) => n.label);
  return asWritten(
    labels.length === 2 ? `${withJosa(labels[0], "과/와")} ${labels[1]}` : labels.join(", "),
  );
}
export const exampleTogether = (needs: readonly Need[]): string =>
  `예) ${needs.map((n) => n.example).join(", ")}`;

/** 글 AI 가 답하지 못했을 때: 글에서 가격 · 날짜 · 할인 · 인원만 규칙으로 (지어 넣지 않음) */
export function readByRule(text: string): Understood {
  const c = carryFrom(undefined, text);
  const said = spokenAmounts(text);
  const price = c.price ?? (said.length === 1 ? said[0] : undefined);
  return {
    ...(price ? { price } : {}),
    ...(c.date ? { date: c.date } : {}),
    ...(c.benefit ? { benefit: c.benefit } : {}),
    ...(c.people ? { people: c.people } : {}),
  };
}

/** 한 번 묶어 물은 뒤에는 비어 있어도 다시 묻지 않는 차례 */
const ONCE: readonly Turn["id"][] = ["price", "benefit", "period", "cond"];
export function skippedAfter(turns: readonly Turn[], s: ChatState): ChatState["skipped"] {
  return new Set([
    ...s.skipped,
    ...turns.filter((t) => ONCE.includes(t.id) && !turnFilled(t, s)).map((t) => t.id),
  ]);
}
/** 부탁 글이면 없어도 되는 빈칸(혜택)은 묻지 않는다 — 확인 카드에서 더 넣을 수 있음 */
export const optionalBlank = (plan: AutoPlan): Record<string, string> =>
  Object.fromEntries(plan.asks.filter((a) => a.optional).map((a) => [a.id, ""]));
/** 묶어 물은 뒤 틀의 가격 · 할인율 · 혜택 · 횟수 하나는 비워 둔다 (메뉴 이름 · 날짜 · 적립 횟수는 없으면 문구가 안 되어 다시 물음) */
export function blankAfter(plan: AutoPlan): Record<string, string> {
  const counts = plan.asks.filter((a) => a.kind === "count").length;
  return Object.fromEntries(
    plan.asks
      .filter(
        (a) =>
          a.optional ||
          a.kind === "price" ||
          a.kind === "percent" ||
          a.kind === "benefit" ||
          (a.kind === "count" && counts === 1),
      )
      .map((a) => [a.id, ""]),
  );
}
