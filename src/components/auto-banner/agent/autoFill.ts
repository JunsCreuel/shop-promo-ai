import type { IndustryId } from "../brief";
import type { SituationForm } from "../situations";
import { exampleMenuOf, fillOf } from "../situationExamples";

/**
 * "알아서 정해 주세요" 길 (P-023, 2026-11-29 대표 "이것도 모르겠고 그냥 너가 알아서 만들어줘라고 하면 넣을 내용을 스스로 판단해서 … 사용자에게 역으로 물어보는 항목도 있어야 해").
 * 업종 · 홍보를 고르면 우리 표(상황 예시 줄, 이름꼴)로 넣을 글 틀을 먼저 보여 주고("이렇게 넣을까요?"), 지어낼 수 없는 사실(메뉴 이름 · 가격 · 날짜 · 할인 폭 · 인원 · 횟수)만 하나씩 묻는다.
 * 사실은 지어 넣지 않는다 — 틀의 빈칸은 손님 답으로만 채운다. 글 AI 없이 표로만.
 */
export type AutoKind = "menu" | "price" | "date" | "percent" | "people" | "count" | "benefit";
export type AutoAsk = { id: string; kind: AutoKind; ask: string; placeholder: string; optional?: boolean };
/** 틀 조각: 글 그대로 또는 빈칸(보일 이름) */
export type AutoPart = string | { blank: string; ask: string };
export type AutoPlan = { parts: AutoPart[]; asks: AutoAsk[]; menuPrice: boolean };

const PRICE = /(?:\d{1,3}(?:,\d{3})+|\d+)\s*원/;
const DATE = /\d{1,2}\s*월\s*\d{1,2}\s*일/;
const UNIT = /\d+\s*(개월|회|잔|일|g|명)$/;
/** 빈칸 뒤 낱말 중 질문에 붙여도 자연스러운 것 ("몇 잔 적립인가요?") */
const NEXT_OK = new Set(["적립", "무료", "회원권", "챌린지"]);

function kindOf(ex: string): AutoKind {
  if (PRICE.test(ex)) return "price";
  if (DATE.test(ex)) return "date";
  if (/%/.test(ex)) return "percent";
  if (/\d+\s*명/.test(ex)) return "people";
  if (UNIT.test(ex)) return "count";
  return "menu";
}

/** 그 상황의 틀 · 물을 것. 예시 줄이 없는 상황(배달·포장 안내 등)은 홍보 이름 한 줄 + 혜택만 */
/** own = 손님이 쓴 글 (부탁 말을 뺀 것) — 예시 줄이 없는 홍보는 홍보 이름 대신 이 글을 넣을 글로 (P-029 A 후속 3: 넣을 글이 "메뉴판·가격표" 그대로였음) */
export function autoPlan(situationId: string, label: string, industry: IndustryId | "", form: SituationForm, own = ""): AutoPlan {
  const { text, words } = fillOf(situationId);
  const parts: AutoPart[] = [];
  const asks: AutoAsk[] = [];
  const item = industry === "fitness" ? "수업" : situationId.endsWith("-goods") ? "상품" : "메뉴";
  if (!text) parts.push(own.trim() || label);
  let rest = text;
  words.forEach((w, i) => {
    const at = rest.indexOf(w);
    const before = rest.slice(0, at);
    rest = rest.slice(at + w.length);
    if (before) parts.push(before);
    const kind = kindOf(w);
    const next = rest.trim().split(/\s+/)[0] ?? "";
    const unit = UNIT.exec(w)?.[1] ?? "";
    const ask =
      kind === "price" ? "가격은 얼마인가요?" : kind === "date" ? (/^오픈/.test(next) ? "언제 여나요?" : /^휴무/.test(next) ? "언제 쉬나요?" : "날짜는 언제인가요?") : kind === "percent" ? "몇 % 할인인가요?" : kind === "people" ? "몇 명까지인가요?" : kind === "count" ? `몇 ${unit}${NEXT_OK.has(next) ? ` ${next}` : ""}인가요?` : `어떤 ${item}인가요?`;
    const blank = kind === "price" ? "가격" : kind === "date" ? "날짜" : kind === "percent" ? "할인" : kind === "people" ? "인원" : kind === "count" ? (unit === "개월" || unit === "일" ? "기간" : unit === "회" ? "횟수" : "개수") : `${item} 이름`;
    parts.push({ blank, ask });
    asks.push({ id: `w${i}`, kind, ask, placeholder: `예) ${w}` });
  });
  if (rest) parts.push(rest);
  // 메뉴 칸이 있는 홍보인데 틀에 가격이 없으면 가격도 묻는다 (메뉴 · 가격 한 줄)
  const menuPrice = Boolean(form.menus) && !asks.some((a) => a.kind === "price") && asks.some((a) => a.kind === "menu");
  if (menuPrice) asks.push({ id: "price", kind: "price", ask: "가격은 얼마인가요?", placeholder: `예) ${exampleMenuOf(situationId)?.[1] ?? "9000"}` });
  // 혜택은 있으면 (없으면 "따로 없어요") — 틀 자체가 혜택(무료 · 할인 · 1+1 · 증정)이면 묻지 않음
  if (form.offer && !asks.some((a) => a.kind === "percent") && !/(무료|할인|1\+1|증정)/.test(text)) asks.push({ id: "benefit", kind: "benefit", ask: "혜택이 있나요?", placeholder: "예) 첫 방문 음료 증정", optional: true });
  return { parts, asks, menuPrice };
}

const digits = (s: string) => s.replace(/[^\d]/g, "");
const squash = (s: string) => s.replace(/\s+/g, "");

/** 이미 알아들은 사실로 채울 수 있는 빈칸 (문답 읽기 결과 — 글에 있던 값만). 횟수 · 개수는 채우지 않고 묻는다 */
export function prefillAnswers(plan: AutoPlan, facts: { menuName?: string; price?: string; date?: string; benefit?: string; people?: string }): Record<string, string> {
  const out: Record<string, string> = {};
  for (const a of plan.asks) {
    const v =
      a.kind === "menu" ? facts.menuName : a.kind === "price" ? facts.price : a.kind === "date" ? facts.date : a.kind === "people" ? facts.people : a.kind === "benefit" ? facts.benefit : a.kind === "percent" ? /\d{1,2}\s*%/.exec(facts.benefit ?? "")?.[0] : undefined;
    if (v?.trim()) out[a.id] = v.trim();
  }
  return out;
}

/** 답을 틀에 넣는 꼴로 ("8000" → "8,000원", "20" → "20%", "3" → "3개월") — 숫자만 적었을 때만 단위를 붙인다 */
export function normalizeAnswer(kind: AutoKind, ex: string, v: string): string {
  const t = v.trim();
  const onlyNum = /^[\d,\s]+$/.test(t);
  if (!onlyNum) return t;
  const d = digits(t);
  if (kind === "price") return `${Number(d).toLocaleString("ko-KR")}원`;
  if (kind === "percent") return `${d}%`;
  if (kind === "people") return `${d}명`;
  if (kind === "count") return `${d}${UNIT.exec(ex.replace(/^예\)\s*/, ""))?.[1] ?? ""}`;
  return t;
}

/**
 * 모든 답을 받은 뒤: 넣을 글 한 줄 + 메뉴 칸 · 혜택 칸.
 * heard = 글에서 들은 사실 — 틀에 무료 · 할인이 있어 혜택을 묻지 않았어도 들은 혜택은 버리지 않는다 (P-029 A 3, 2026-12-01 손님 시험 "PT 2회 무료"가 빠짐)
 */
export function autoResult(plan: AutoPlan, answers: Readonly<Record<string, string>>, heard: { benefit?: string } = {}): { content: string; menu?: { name: string; price: string }; benefit?: string } {
  let i = 0;
  const content = plan.parts
    .map((p) => {
      if (typeof p === "string") return p;
      const a = plan.asks[i++];
      return normalizeAnswer(a.kind, a.placeholder, answers[a.id] ?? "");
    })
    .join("")
    .replace(/\s{2,}/g, " ")
    .trim();
  const menuAsk = plan.asks.find((a) => a.kind === "menu");
  const priceAsk = plan.asks.find((a) => a.kind === "price");
  const name = menuAsk ? (answers[menuAsk.id] ?? "").trim() : "";
  const price = priceAsk ? digits(answers[priceAsk.id] ?? "") : "";
  const said = (heard.benefit ?? "").trim();
  const benefit = (answers.benefit ?? "").trim() || (said && !squash(content).includes(squash(said)) ? said : "");
  return { content, ...(name || price ? { menu: { name, price } } : {}), ...(benefit ? { benefit } : {}) };
}

/** "알아서 해 줘"류 글인가 (짧은 글에서만 — 사실이 섞인 긴 글은 그대로 읽는다) */
export function wantsAuto(text: string): boolean {
  const t = text.trim();
  return t.length <= 40 && /(알아서|모르겠|아무거나|추천해|맡길게|정해\s*줘|정해\s*주세요)/.test(t);
}
