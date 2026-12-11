import type { IndustryId } from "../brief";
import type { SituationForm } from "../situations";
import { exampleMenuOf, fillOf, parseLine } from "../situationExamples";
import { asWhat, asWritten } from "./asks";
import { priceCut } from "../priceCut";

/**
 * "알아서 정해 주세요" 길 (P-023, 2026-11-29 대표 "이것도 모르겠고 그냥 너가 알아서 만들어줘라고 하면 넣을 내용을 스스로 판단해서 … 사용자에게 역으로 물어보는 항목도 있어야 해").
 * 업종 · 홍보를 고르면 우리 표(상황 예시 줄, 이름꼴)로 넣을 글 틀을 먼저 보여 주고("이렇게 넣을까요?"), 지어낼 수 없는 사실(메뉴 이름 · 가격 · 날짜 · 할인 폭 · 인원 · 횟수)만 하나씩 묻는다.
 * 사실은 지어 넣지 않는다 — 틀의 빈칸은 손님 답으로만 채운다. 글 AI 없이 표로만.
 */
export type AutoKind = "menu" | "price" | "date" | "percent" | "people" | "count" | "benefit";
export type AutoAsk = {
  id: string;
  kind: AutoKind;
  ask: string;
  placeholder: string;
  optional?: boolean;
};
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

/** 틀에만 있는 조건 — 손님이 말하지 않았으면 뺀다 (부탁 글은 "이렇게 넣을까요?"를 거치지 않아, "첫 달 할인" 같은 말이 확인 없이 들어갔음) */
const CONDS = ["평일", "점심", "주말", "저녁", "겨울", "한정", "첫 주", "첫 달", "무료"];
function saidOnly(text: string, own: string): string {
  if (!own.trim() || /적립/.test(text)) return text;
  const has = (w: string) => squash(own).includes(squash(w));
  const t = CONDS.reduce((v, w) => (has(w) ? v : v.replace(w, " ")), text);
  return (has("1+1") ? t : t.replace("1+1", "할인")).replace(/\s{2,}/g, " ").trim();
}

/** 그 상황의 틀 · 물을 것. 예시 줄이 없는 상황(배달·포장 안내 등)은 홍보 이름 한 줄 + 혜택만 */
/** own = 손님이 쓴 글 (부탁 말을 뺀 것) — 예시 줄이 없는 홍보는 홍보 이름 대신 이 글을 넣을 글로 (P-029 A 후속 3: 넣을 글이 "메뉴판·가격표" 그대로였음) */
/** offered = PROMO 가 먼저 권한 홍보의 글 틀 (손님이 그 말을 보고 눌렀으므로 "봄 한정" 같은 말을 빼지 않는다, firstOffer.ts) */
/** said = 손님이 쓴 부탁 글 그대로 (조건 낱말을 볼 글 — 부탁 말을 빼면 own 이 빌 수 있어서, 없으면 own) */
export function autoPlan(
  situationId: string,
  label: string,
  industry: IndustryId | "",
  form: SituationForm,
  own = "",
  offered = "",
  said = own,
): AutoPlan {
  const parsed = offered ? parseLine(offered) : fillOf(situationId);
  let line = parsed.text;
  let words = parsed.words;
  // 정가 → 판매가를 말했고 할인율은 말하지 않았으면 틀의 할인율 빈칸을 뺀다 — 묻지 않고, 혜택은 들은 금액 쌍 그대로
  // (2026-12-08 대표: "정가 8만원에서 64,000원" 뒤에 "할인율은 어떻게 표기하길 원하시나요?"를 묻고 카드에서 정가가 빠짐)
  if (!offered && priceCut([said]) && !/\d\s*%/.test(said)) {
    for (const w of words.filter((x) => kindOf(x) === "percent"))
      line = line
        .replace(w, " ")
        .replace(/\s{2,}/g, " ")
        .trim();
    words = words.filter((x) => kindOf(x) !== "percent");
  }
  const text = offered ? line : saidOnly(line, said);
  const parts: AutoPart[] = [];
  const asks: AutoAsk[] = [];
  const item =
    industry === "fitness"
      ? "수업"
      : industry === "skin"
        ? "관리"
        : industry === "clinic"
          ? "시술"
          : situationId.endsWith("-goods")
            ? "상품"
            : "메뉴";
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
      kind === "price"
        ? asWritten("가격")
        : kind === "date"
          ? asWritten(/^(오픈|휴무)/.exec(next) ? `${next.slice(0, 2)} 날짜` : "날짜")
          : kind === "percent"
            ? asWritten("할인율")
            : kind === "people"
              ? asWritten("인원")
              : kind === "count"
                ? asWritten(
                    `${NEXT_OK.has(next) ? `${next} ` : ""}${unit === "개월" || unit === "일" ? "기간" : unit === "회" ? "횟수" : "개수"}`,
                  )
                : asWhat(item);
    const blank =
      kind === "price"
        ? "가격"
        : kind === "date"
          ? "날짜"
          : kind === "percent"
            ? "할인"
            : kind === "people"
              ? "인원"
              : kind === "count"
                ? unit === "개월" || unit === "일"
                  ? "기간"
                  : unit === "회"
                    ? "횟수"
                    : "개수"
                : `${item} 이름`;
    parts.push({ blank, ask });
    asks.push({ id: `w${i}`, kind, ask, placeholder: `예) ${w}` });
  });
  if (rest) parts.push(rest);
  // 메뉴 칸이 있는 홍보인데 틀에 가격이 없으면 가격도 묻는다 (메뉴 · 가격 한 줄)
  const menuPrice =
    Boolean(form.menus) &&
    !asks.some((a) => a.kind === "price") &&
    asks.some((a) => a.kind === "menu");
  if (menuPrice)
    asks.push({
      id: "price",
      kind: "price",
      ask: asWritten("가격"),
      placeholder: `예) ${exampleMenuOf(situationId)?.[1] ?? "9000"}`,
    });
  // "1+1" 틀인데 손님은 할인이라고만 했으면 어떤 할인인지는 꼭 알아야 한다
  if (/1\+1/.test(line) && !/1\+1/.test(text))
    asks.push({ id: "benefit", kind: "benefit", ask: asWhat("할인"), placeholder: "예) 1+1" });
  // 혜택은 있으면 (없으면 "따로 없어요") — 틀 자체가 혜택(무료 · 할인 · 1+1 · 증정)이면 묻지 않음
  else if (
    form.offer &&
    !asks.some((a) => a.kind === "percent") &&
    !/(무료|할인|1\+1|증정)/.test(text)
  )
    asks.push({
      id: "benefit",
      kind: "benefit",
      ask: "혜택 추가를 원하시나요?",
      placeholder: "예) 첫 방문 음료 증정",
      optional: true,
    });
  return { parts, asks, menuPrice };
}

const digits = (s: string) => s.replace(/[^\d]/g, "");
const squash = (s: string) => s.replace(/\s+/g, "");

/**
 * 이미 알아들은 사실로 채울 수 있는 빈칸 (문답 읽기 결과 — 글에 있던 값만).
 * 정가 → 판매가 틀은 정가(was)를 들었을 때만 둘 다 채우고, 횟수 · 개수는 손님 글(said)에 그 단위가 빈칸 수만큼 있을 때만 (어느 것인지 짐작하지 않음).
 */
export function prefillAnswers(
  plan: AutoPlan,
  facts: {
    menuName?: string;
    price?: string;
    was?: string;
    date?: string;
    benefit?: string;
    people?: string;
    said?: string;
  },
): Record<string, string> {
  const out: Record<string, string> = {};
  const prices = plan.asks.filter((a) => a.kind === "price");
  const unitOf = (a: AutoAsk) => UNIT.exec(a.placeholder)?.[1] ?? "";
  for (const a of plan.asks) {
    const same = plan.asks.filter((x) => x.kind === "count" && unitOf(x) === unitOf(a));
    const counts =
      a.kind === "count"
        ? Array.from((facts.said ?? "").matchAll(/(\d+)\s*(개월|회|잔|일|g|명)/g)).filter(
            (m) => m[2] === unitOf(a),
          )
        : [];
    const v =
      a.kind === "menu"
        ? facts.menuName
        : a.kind === "price"
          ? prices.length > 1 && a === prices[0]
            ? facts.was
            : facts.price
          : a.kind === "date"
            ? facts.date
            : a.kind === "people"
              ? facts.people
              : a.kind === "benefit"
                ? facts.benefit
                : a.kind === "percent"
                  ? /\d{1,2}\s*%/.exec(facts.benefit ?? "")?.[0]
                  : counts.length === same.length
                    ? counts[same.indexOf(a)][0]
                    : undefined;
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
export function autoResult(
  plan: AutoPlan,
  answers: Readonly<Record<string, string>>,
  heard: { benefit?: string } = {},
): { content: string; menu?: { name: string; price: string }; benefit?: string } {
  let i = 0;
  const content = plan.parts
    .map((p) => {
      if (typeof p === "string") return p;
      const a = plan.asks[i++];
      return normalizeAnswer(a.kind, a.placeholder, answers[a.id] ?? "");
    })
    .join("")
    .replace(/\s{2,}/g, " ")
    // 한쪽 가격이 비면 화살표도 뺀다 ("정식 → 8,000원" · "정식 9,000원 →")
    .replace(/([^원\s])\s*→\s*/, "$1 ")
    .replace(/\s*→\s*$/, "")
    .trim();
  const menuAsk = plan.asks.find((a) => a.kind === "menu");
  // 정가 → 판매가 틀이면 메뉴 가격은 판매가 (뒤 칸)
  const priceAsk = plan.asks.filter((a) => a.kind === "price").pop();
  const name = menuAsk ? (answers[menuAsk.id] ?? "").trim() : "";
  const price = priceAsk ? digits(answers[priceAsk.id] ?? "") : "";
  const said = (heard.benefit ?? "").trim();
  const benefit =
    (answers.benefit ?? "").trim() || (said && !squash(content).includes(squash(said)) ? said : "");
  return {
    content,
    ...(name || price ? { menu: { name, price } } : {}),
    ...(benefit ? { benefit } : {}),
  };
}

/** "알아서 해 줘"류 글인가 (짧은 글에서만 — 사실이 섞인 긴 글은 그대로 읽는다) */
export function wantsAuto(text: string): boolean {
  const t = text.trim();
  return t.length <= 40 && /(알아서|모르겠|아무거나|추천해|맡길게|정해\s*줘|정해\s*주세요)/.test(t);
}
