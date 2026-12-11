import { INDUSTRY_TILES } from "../brief";
import { OPEN_INDUSTRIES } from "../situations";
import { CARDS_OPEN, COUPON_OPEN, MENU_OPEN } from "../productRules";
import { CHAT_GOODS, type ChatGood } from "./goods";
import { FIRST_PRICE, SHOWN_PRICE_ITEMS } from "@/lib/credits/plans";
import { numbersIn, spokenAmounts, wordIn } from "./understandCheck";

/**
 * 만들기 대화 에이전트 1단계 (2026-12-02 대표 "문답이라는 게 에이전트와 사용자 간의 소통이 가능해야 한다" → "1단계부터 진행해").
 * 사장님이 글을 보낼 때마다 글 AI(/api/auto/understand) 가 칸을 채우는 것과 함께 kind(주문 · 질문 · 잡담)와 짧은 답(reply)을 준다.
 * 이 파일은 서버·화면이 같이 쓰는 순수 부분: 서비스 사실표(답은 이 안에서만) · 답 검사 · 대화 기록 꼴.
 */

/** order = 주문 내용 · 지금 질문의 답 / question = 서비스에 대한 질문 / chat = 인사 · 그 밖의 말 */
export type TalkKind = "order" | "question" | "chat";
export const TALK_KINDS: readonly TalkKind[] = ["order", "question", "chat"];
/** 화면이 서버에 보내는 지난 대화 (최근 것만) */
export type TalkLine = { who: "owner" | "promo"; text: string };
export const TALK_KEEP = 6;
export const REPLY_MAX = 160;

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
const label = (id: string) =>
  INDUSTRY_TILES.find((t) => !t.later && (t.members as readonly string[]).includes(id))?.label ??
  id;

/** goods.ts 의 soon 은 "productRules 가 열기 전까지" — 연 상품(메뉴판 · 쿠폰)은 준비 중이라고 답하지 않는다 */
const OPENED: Partial<Record<string, boolean>> = {
  menu: MENU_OPEN,
  cards: CARDS_OPEN,
  coupon: COUPON_OPEN,
};
const isSoon = (g: ChatGood) => Boolean(g.soon) && !OPENED[g.id];

/** 글 AI 가 답할 때 쓰는 사실 (가격 · 상품 · 업종은 코드의 표에서 — 사이트와 어긋나지 않게) */
export function serviceFacts(): string {
  const goods = CHAT_GOODS.filter((g) => !isSoon(g)).map((g) => `${g.name}(${g.spec})`);
  const soonGoods = CHAT_GOODS.filter(isSoon).map((g) => g.name);
  const open = [...OPEN_INDUSTRIES].map(label);
  const closed = INDUSTRY_TILES.filter(
    (t) => t.later || t.members.every((m) => !OPEN_INDUSTRIES.has(m)),
  ).map((t) => t.label);
  const prices = SHOWN_PRICE_ITEMS.map((p) => `${p.name} ${won(p.price)}: ${p.lines.join(", ")}`);
  return [
    "- PROMO 는 동네 가게 홍보물을 만들어 주는 서비스. 사장님이 알릴 내용을 적으면 완성된 홍보물 시안이 나온다 (템플릿을 고치는 도구가 아님).",
    `- 지금 만들 수 있는 것: ${goods.join(", ")}`,
    `- 준비 중인 것: ${soonGoods.join(", ")}`,
    `- 지금 되는 업종: ${open.join(", ")}. 준비 중인 업종: ${closed.join(", ")}`,
    "- 개인(가게 없이)도 웹 배너 · SNS 피드를 만들 수 있다 (화면 맨 위 '개인').",
    "- 한 번 만들면 서로 다른 디자인 시안 2개가 먼저 나오고, '다른 시안 세트 추가제작'으로 2개씩 더 볼 수 있다.",
    "- 시안마다 '문구 수정'(글자 고치기) · '디테일 수정'(말로 부탁하기)이 있다. 입력한 가격 · 날짜를 시안의 글자와 대조해 틀린 시안은 보여 주지 않는다.",
    "- 사장님 상품 · 가게 사진을 올리면 그 사진으로 만든다 (입력창 왼쪽 +).",
    `- 요금(건당, 부가세 포함): ${prices.join(" / ")}. 첫 구매 1건은 ${won(FIRST_PRICE)}.`,
    "- 가입하면 무료 체험 1건(시안 2개, 미리보기 표시가 들어감)으로 먼저 만들어 볼 수 있다. 결제는 아직 준비 중.",
    "- 로그인은 구글 계정으로, '만들기'를 누를 때 한다.",
  ].join("\n");
}

/** 앞 글자에 받침이 있나 (한글이 아니면 숫자 · 영문 — "이에요"로) */
function hasBatchim(ch: string): boolean {
  const c = ch.charCodeAt(0);
  if (c < 0xac00 || c > 0xd7a3) return true;
  return (c - 0xac00) % 28 !== 0;
}
/** 합쇼체 끝말 → 해요체 (긴 것부터). 대표 2026-12-03 "말투가 섞이지 않게 통일" — 답에 "쓰시면 됩니다"와 "~이에요"가 섞여 나왔음 */
const HAEYO: readonly [RegExp, string][] = [
  [/드리겠습니다/g, "드릴게요"],
  [/하겠습니다/g, "할게요"],
  [/만들겠습니다/g, "만들게요"],
  [/넣겠습니다/g, "넣을게요"],
  [/알겠습니다/g, "알겠어요"],
  [/주십시오/g, "주세요"],
  [/하십시오/g, "하세요"],
  [/십시오/g, "세요"],
  [/드립니다/g, "드려요"],
  [/됩니다/g, "돼요"],
  [/합니다/g, "해요"],
  [/있습니다/g, "있어요"],
  [/없습니다/g, "없어요"],
  [/같습니다/g, "같아요"],
  [/좋습니다/g, "좋아요"],
  [/받습니다/g, "받아요"],
  [/맞습니다/g, "맞아요"],
  [/봅니다/g, "봐요"],
  [/줍니다/g, "줘요"],
  [/옵니다/g, "와요"],
  [/갑니다/g, "가요"],
  [/만듭니다/g, "만들어요"],
  [/됩니까/g, "되나요"],
  [/합니까/g, "하나요"],
  [/있습니까/g, "있나요"],
];
/**
 * 모든 대화(카드뉴스 · 블로그 · 포스터 · 디테일 수정)의 말투 (2026-12-04 대표 "고급지고 약간 전문적인 명칭을 사용해야 해, '고백으로 열까?' 같은 어법에 맞지 않는 질문을 하면 안 돼").
 * 글 AI 지시문 끝에 붙인다.
 */
export const AGENT_VOICE = `# 말투 (사용자에게 하는 말 · 고르는 말 전부)
- 디자인 에이전시의 담당 에디터처럼 정중하고 간결하게, 주어와 목적어가 맞는 완결된 문장으로 말합니다. 처음 읽는 사람이 한 번에 이해하고 무엇을 답하면 되는지 알 수 있어야 합니다.
- 업계에서 통하는 용어를 씁니다: 시안, 표지, 본문, 도입부, 소제목, 구성, 문구, 배색, 서체, 레이아웃, 분위기, 분량, 소재, 제작, 반영.
- 비유하거나 줄인 말로 묻지 않습니다. 이렇게 쓰지 않습니다: "고백으로 열까요?", "큰 낱말로 열까요?", "첫머리에 넣어 볼게요", "차례대로 풀어 썼어요", "어떤 느낌이 좋아요?". 이렇게 씁니다: "도입부에 반영해 드릴게요.", "세탁과 건조 순서로 구성했어요.", "어떤 분위기의 시안을 원하시나요?"
- 되묻는 말은 "어떤 ○○로 제작을 원하시나요?" 나 "○○은 어떻게 표기하길 원하시나요?" 꼴로 통일합니다. "알려 주세요", "알려 주시면 ~해 드릴게요", "~인가요?", "~할까요?" 로 묻지 않습니다.
- chips 가 있으면 "~해 줘" 대신 짧은 이름꼴로 씁니다: "보관법 추가", "도입부 간결하게", "사진 없이 진행".`;

/** 해요체로 맞춘다 (모르는 합쇼체 끝말은 그대로 — 지시문이 해요체만 쓰게 하고, 이것은 새는 것만 막음) */
export function toHaeyo(text: string): string {
  let s = text;
  for (const [re, to] of HAEYO) s = s.replace(re, to);
  // "~입니다" = 앞 글자 받침에 따라 이에요 / 예요
  s = s.replace(
    /(.)입니다/g,
    (_, prev: string) => `${prev}${hasBatchim(prev) ? "이에요" : "예요"}`,
  );
  return s;
}

/** 숫자 속 쉼표만 뺀다 (9,000 = 9000) — 띄어쓰기는 숫자를 나누는 자리라 둔다 */
const squash = (s: string) => s.replace(/(\d),(?=\d{3})/g, "$1");
/**
 * 글 AI 의 답 검사 (지어내지 않게): 사장님 글 · 사실표에 없는 숫자, "AI" 같은 말, 너무 긴 답은 버린다 (빈 글 → 화면은 답 없이 다음 질문).
 */
export function checkReply(reply: string, ownerTexts: readonly string[], facts: string): string {
  const r = toHaeyo(reply.replace(/\s+/g, " ").trim());
  if (!r || r.length > REPLY_MAX) return "";
  if (/\bAI\b|인공지능|챗봇|GPT|Claude|클로드/i.test(r)) return "";
  const have = new Set([
    ...(squash([...ownerTexts, facts].join(" ")).match(/\d+/g) ?? []),
    ...spokenAmounts(ownerTexts.join(" / ")),
  ]);
  const nums = squash(r).match(/\d+/g) ?? [];
  if (!nums.every((n) => have.has(n))) return "";
  return r;
}

/**
 * 주문 말에 붙일 PROMO 답 (2026-12-04 운영 시험: "… 포스터로 준비해 드릴게요. 업종은 카페로 맞춰 드려요." 바로 아래에서 가격을 물음).
 * 알아들은 값은 화면이 줄 · 카드로 보여 주고 빠진 것은 화면이 묻는다 → 손님이 물은 말이 섞였을 때만, 되풀이하는 문장을 빼고 답한다.
 */
const ASKS = /[?？]|나요|까요|되나|될까|가능해|가능한가|돼요\s*$|뭐가|어때|어떻게|얼마예|얼마에/;
export const orderReply = (said: string, reply: string): string =>
  ASKS.test(said) ? dropEcho(reply) || reply : "";
const ECHO =
  /알아들었|하셨네요|주셨네요|주셨어요|맞춰\s*(드릴|둘|두|넣)|넣어\s*(드릴|둘|뒀|두었)|만들어\s*드릴게요|적어\s*주시면|알려\s*주시면|확인했어요|확인했네요/;
export function dropEcho(reply: string): string {
  return (reply.match(/[^.!?]+[.!?]*/g) ?? [])
    .map((x) => x.trim())
    .filter((x) => x && !ECHO.test(x))
    .join(" ");
}

/**
 * 이미 들어간 값을 바꾸라는 말 (대표 2026-12-03 "에이전트 고도화": 이름을 묻는 차례에 "가격 9500원으로 바꿔 줘"라고 하면 그 글이 통째로 가게 이름이 됐음).
 * 글 AI 가 바꿀 칸 · 값을 주고, 화면이 그 칸만 바꾼 뒤 무엇을 바꿨는지 우리 말로 알린다 (changeNote).
 */
export const CHANGE_FIELDS = [
  "shopName",
  "menuName",
  "price",
  "benefit",
  "date",
  "people",
] as const;
export type ChangeField = (typeof CHANGE_FIELDS)[number];
export type TalkChange = { field: ChangeField; value: string };
const FIELD_OBJ: Record<ChangeField, string> = {
  shopName: "가게 이름을",
  menuName: "메뉴를",
  price: "가격을",
  benefit: "혜택을",
  date: "날짜를",
  people: "인원을",
};

/** 바꿀 값 검사: 표에 있는 칸만 · 숫자는 사장님 글에 있는 것만 · 이름은 글에 그대로 있는 것만 (지어내지 않게) */
export function checkChanges(
  raw: readonly { field: string; value: string }[],
  text: string,
): TalkChange[] {
  const out: TalkChange[] = [];
  for (const r of raw) {
    if (!(CHANGE_FIELDS as readonly string[]).includes(r.field)) continue;
    const field = r.field as ChangeField;
    if (out.some((c) => c.field === field)) continue;
    let v = r.value.trim().slice(0, field === "benefit" || field === "date" ? 60 : 40);
    if (field === "price") v = v.replace(/[^\d]/g, "");
    if (!v) continue;
    if (
      field === "shopName" || field === "menuName"
        ? !wordIn(v, text)
        : /\d/.test(v)
          ? !numbersIn(v, text)
          : !wordIn(v, text)
    )
      continue;
    out.push({ field, value: v });
  }
  return out.slice(0, 4);
}

/** "~으로 / ~로": 받침이 있으면 으로(ㄹ 받침은 로), 한글이 아니면(숫자 · % · 영문) 로 */
export function roOf(word: string): string {
  const c = word.trim().slice(-1).charCodeAt(0);
  if (!(c >= 0xac00 && c <= 0xd7a3)) return "로";
  const jong = (c - 0xac00) % 28;
  return jong === 0 || jong === 8 ? "로" : "으로";
}

/** 바꾼 것을 알리는 우리 말 (글 AI 답 대신 — 실제로 바꾼 것만 말하게). 예: "가격을 9,500원으로 바꿨어요." */
export function changeNote(applied: readonly TalkChange[]): string {
  if (!applied.length) return "";
  const parts = applied.map((c) => {
    const v = c.field === "price" ? won(Number(c.value)) : c.value;
    return `${FIELD_OBJ[c.field]} ${v}${roOf(v)}`;
  });
  return `${parts.join(", ")} 바꿨어요.`;
}

/** 글 AI 에게 보여 줄 지금 주문서 (답할 때 · 바꿀 값을 알아볼 때). 사장님이 적은 값이라 답의 숫자 검사에도 쓴다 */
export const ORDER_MAX = 800;
export type OrderView = {
  goods?: string;
  industry?: string;
  situation?: string;
  name?: string;
  menu?: string;
  price?: string;
  benefit?: string;
  period?: string;
  extra?: readonly (readonly [string, string])[];
  content?: string;
  wish?: string;
};
export function orderSummary(o: OrderView): string {
  const rows: [string, string | undefined][] = [
    ["상품", o.goods],
    ["업종", o.industry],
    ["홍보", o.situation],
    ["가게 이름", o.name],
    ["메뉴", o.menu],
    ["가격", o.price && /^\d+$/.test(o.price) ? won(Number(o.price)) : o.price],
    ["혜택", o.benefit],
    ["기간", o.period],
    ...(o.extra ?? []).map(([k, v]): [string, string] => [k, v]),
    ["디자인 요청", o.wish],
    ["알릴 내용", o.content],
  ];
  return rows
    .filter(([, v]) => v?.trim())
    .map(([k, v]) => `${k}: ${(v as string).replace(/\s+/g, " ").trim().slice(0, 160)}`)
    .join("\n")
    .slice(0, ORDER_MAX);
}
