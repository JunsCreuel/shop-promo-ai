import { WEB_KEYS, type Brief, type IndustryId } from "../brief";
import {
  OPEN_INDUSTRIES,
  formFor,
  monthPicks,
  situationById,
  situationsFor,
  type Situation,
  type SituationExtra,
} from "../situations";
import { fillOf, inExamples } from "../situationExamples";
import { asWhat, asWritten } from "./asks";
import { isWebEventId } from "../webEvents";
import { fakesDiscount } from "./understandCheck";

/**
 * 대화형 만들기의 차례 (P-019, 2026-11-28 대표 "Genspark 디자인 에이전트 같은 느낌", 안 = docs/design/ux-review-2026-11-26/agent-create.md 3장).
 * 정해진 질문 순서 + 칩 (6장 질문 1 팀장 결정): 말은 우리가 쓴 문장, 대화마다 글 AI 를 부르지 않는다.
 *
 * 대화 기록은 따로 저장하지 않고 주문서 값에서 계산한다 — 차례 = 아직 안 채운 첫 칸.
 * 그래서 "이어서 만들기"(P-013 ②)는 저장된 주문서만으로 멈춘 차례부터 열리고, 가입 질문에서 고른 업종 · 마이페이지 가게 이름은 묻지 않고 넘어간다.
 * 글 칸은 입력창에서 보내야 주문서에 들어가서(보내기 전에는 입력창만 바뀜) 적는 도중에 차례가 넘어가지 않는다.
 */
export type TurnId =
  | "content"
  | "industry"
  | "situation"
  | "photo"
  | "price"
  | "name"
  | "confirm"
  | WebTurnId
  | `extra:${string}`;
/** 웹배너 차례 (P-028 C): 올릴 곳 · 파는 상품 · 이벤트 · 혜택 · 기간 · 조건 */
export type WebTurnId = "place" | "item" | "event" | "benefit" | "period" | "cond";
export type Turn =
  { id: Exclude<TurnId, `extra:${string}`> } | { id: `extra:${string}`; extra: SituationExtra };

export type ChatState = {
  personal: boolean;
  /** 웹배너 (P-028 C 2026-12-01 대표 "업종 대신 이벤트 종류"): 업종 · 홍보 대신 올릴 곳 · 파는 상품 · 이벤트 · 혜택 (webFlow.ts) */
  web?: boolean;
  brief: Pick<Brief, "industry" | "situation" | "content" | "extra">;
  /** 웹배너 혜택 · 기간 (가게 칸 benefit · period) */
  offer?: { benefit: string; period: string };
  name: string;
  /** 웹배너 파는 상품을 글 낱말로 미리 채웠고 아직 확인 전이면 false → "○○ 맞나요?" (P-029 A 후속) */
  itemOk?: boolean;
  /** 메뉴 칸 첫 줄 (할인 홍보의 원래 가격을 물을 때) */
  menu?: { name: string; price: string };
  photoCount: number;
  /** 손님이 "따로 없어요" · "그 밖의 홍보"로 넘긴 차례 (이 화면에서만) */
  skipped: ReadonlySet<TurnId>;
};

/** 고른 상황에만 있는 꼭 적을 칸 (brief.ts briefForm · missingOf 와 같은 칸) */
function requiredExtras(b: ChatState["brief"]): SituationExtra[] {
  return formFor(situationById(b.situation), b.industry).extras.filter((x) => x.required);
}
/** 꼭 적을 칸이 있으면 알릴 내용은 선택 (missingOf 와 같은 규칙) */
export function contentOptional(b: ChatState["brief"]): boolean {
  return requiredExtras(b).length > 0;
}

/** 할인 혜택인가 ("3,000원 할인" · "20%" · "반값") — 그러면 원래 가격이 있어야 포스터에 할인이 읽힌다 */
const DISCOUNT = /할인|%|반값|세일/;
/**
 * 원래 가격을 물을 차례인가 (P-029 A 2, 2026-12-01 손님 시험: 할인 금액만 적으면 가격 칸이 빈 채 만들어짐).
 * 메뉴 칸이 있는 홍보 · 메뉴 이름이 있음 · 혜택이 할인일 때 — 가격이 이미 있으면 채운 차례로 지나간다.
 */
/** 혜택 · 기간이 홍보의 알맹이인 홍보 (할인 · 시즌 · 한정 · 기념일 · 첫 방문 · PT · 할인 행사) — 그리기 전에 대화에서 묻는다 ("해당 없음"으로 넘김) */
const OFFER_KEYS: ReadonlySet<string> = new Set([
  "sale",
  "season",
  "limited",
  "anniversary",
  "welcome",
  "pt",
  "event",
]);
export function asksOffer(b: ChatState["brief"]): boolean {
  const sit = situationById(b.situation);
  return (
    Boolean(sit) &&
    OFFER_KEYS.has(sit!.id.slice(sit!.industry.length + 1)) &&
    formFor(sit, b.industry).offer
  );
}

function asksPrice(s: ChatState): boolean {
  return (
    Boolean(formFor(situationById(s.brief.situation), s.brief.industry).menus) &&
    Boolean(s.menu?.name.trim()) &&
    DISCOUNT.test(s.offer?.benefit ?? "")
  );
}

/** 이 주문에서 묻는 차례 (순서대로). 가게 = 알릴 내용 → 업종 → 상황 → (사람 소개) 사진 → 상황 칸 → (할인이면) 원래 가격 → 가게 이름 → 확인, 개인 = 알릴 내용 → 이름 → 확인 */
export function chatTurns(s: ChatState): Turn[] {
  // 웹배너 = 알릴 내용 → 올릴 곳 → 파는 상품 → 이벤트 → 혜택 → 기간 → 조건 → 상품 사진 → 이름 → 확인 (가게 · 개인 탭 같음, 2026-12-01 팀장 P-028 C)
  if (s.web)
    return (
      [
        "content",
        "place",
        "item",
        "event",
        "benefit",
        "period",
        "cond",
        "photo",
        "name",
        "confirm",
      ] as const
    ).map((id) => ({ id }));
  if (s.personal) return [{ id: "content" }, { id: "name" }, { id: "confirm" }];
  const sit = situationById(s.brief.situation);
  const extras = requiredExtras(s.brief);
  return [
    { id: "content" },
    { id: "industry" },
    { id: "situation" },
    ...(sit?.photoRequired ? [{ id: "photo" as const }] : []),
    ...extras.map((x) => ({ id: `extra:${x.key}` as const, extra: x })),
    ...(asksOffer(s.brief) ? [{ id: "benefit" as const }, { id: "period" as const }] : []),
    ...(asksPrice(s) ? [{ id: "price" as const }] : []),
    { id: "name" },
    { id: "confirm" },
  ];
}

/** 그 차례를 채웠는지 (확인 차례는 늘 열려 있음) */
export function turnFilled(t: Turn, s: ChatState): boolean {
  if (s.skipped.has(t.id)) return true;
  if ("extra" in t) return Boolean((s.brief.extra[t.extra.key] ?? "").trim());
  switch (t.id) {
    case "content":
      return Boolean(s.brief.content.trim());
    case "industry":
      return Boolean(s.brief.industry);
    case "situation":
      return Boolean(s.brief.situation);
    case "photo":
      return s.photoCount > 0;
    case "price":
      return Boolean(s.menu?.price.trim());
    case "name":
      return Boolean(s.name.trim());
    case "confirm":
      return false;
    case "place":
      return Boolean(s.brief.extra[WEB_KEYS.place]);
    case "item":
      return Boolean((s.brief.extra[WEB_KEYS.item] ?? "").trim()) && s.itemOk !== false;
    case "event":
      return isWebEventId(s.brief.situation);
    case "benefit":
      return Boolean(s.offer?.benefit.trim());
    case "period":
      return Boolean(s.offer?.period.trim());
    case "cond":
      return Boolean((s.brief.extra[WEB_KEYS.cond] ?? "").trim());
  }
}

/** 지금 차례: 다시 고치는 차례(editing)가 있으면 그것, 아니면 안 채운 첫 차례 */
export function currentTurn(turns: readonly Turn[], s: ChatState, editing: TurnId | null): Turn {
  return (
    (editing && turns.find((t) => t.id === editing)) ||
    turns.find((t) => !turnFilled(t, s)) ||
    turns[turns.length - 1]
  );
}

/** PROMO 가 묻는 말 (한 번에 하나, 질문형 · 해요체, 설명 문장 없음 — CLAUDE.md 디자인 기준 · 카피 기준집) */
export function askOf(t: Turn, s: ChatState): string {
  if ("extra" in t) {
    return asWritten(t.extra.label.replace(/\s*\(.*\)$/, ""));
  }
  switch (t.id) {
    case "content":
      return !s.web && s.brief.situation && contentOptional(s.brief)
        ? "추가를 원하시는 내용이 있나요?"
        : "홍보물 직접 제작";
    case "industry":
      return asWhat("업종");
    case "situation":
      // 2026-12-08 대표 "버튼 여러 개에서 고르게 하지 말고, 무엇을 원하는지 물어보는 문답만": 주제 칩 대신 묻고 글로 받음
      return asWhat("홍보");
    case "photo":
      return s.web ? "상품 사진 추가를 원하시나요?" : "소개할 분 사진을 넣어 주세요";
    case "price":
      return asWritten(`${s.menu?.name.trim() ?? ""} 원래 가격`.trim());
    case "name":
      return asWritten(s.personal ? "이름이나 활동명" : "가게 이름");
    case "confirm":
      return "이 내용으로 제작할까요?";
    case "place":
      return "게시 용도";
    case "item": {
      const item = (s.brief.extra[WEB_KEYS.item] ?? "").trim();
      return item && s.itemOk === false ? `${item} 맞나요?` : asWhat("상품");
    }
    case "event":
      return asWhat("이벤트");
    case "benefit":
      return asWritten("혜택");
    case "period":
      return asWritten("기간");
    case "cond":
      return "조건 추가를 원하시나요?";
  }
}

/** 업종을 모를 때 첫 차례 예시 (열린 업종 하나씩 — 누르면 업종과 상황이 같이 골라짐) */
const OPEN_EXAMPLES = ["food-lunch", "cafe-order", "fitness-trial"] as const;

/** 첫 차례 "홍보물 직접 제작" 아래 예시 줄: 그 업종의 이번 달 추천 상황부터, 예시 글이 있는 상황만 (빈칸 채우기 P-013) */
export function exampleRows(
  industry: IndustryId | "",
  month: number,
  max = 3,
): { situation: Situation; text: string }[] {
  const pool = industry
    ? [...monthPicks(industry, month).map((p) => situationById(p.id)), ...situationsFor(industry)]
    : OPEN_EXAMPLES.map((id) => situationById(id));
  const out: { situation: Situation; text: string }[] = [];
  for (const s of pool) {
    if (!s || !inExamples(s.id) || out.some((x) => x.situation.id === s.id)) continue;
    const text = fillOf(s.id).text;
    if (text) out.push({ situation: s, text });
    if (out.length >= max) break;
  }
  return out;
}

/**
 * 만들기 첫 화면 예시 문장 카드 (P-020 A, 대표 문서 3 "입력창 아래 카드 4~6개, 업종에 따라 바뀜"): 업종을 알면 그 업종 6개(이번 달 추천부터),
 * 모르면 열린 업종(음식점 · 카페 · 헬스)이 번갈아 2개씩. 누르면 업종 · 상황이 같이 골라진다.
 */
export function startExamples(
  industry: IndustryId | "",
  month: number,
  max = 6,
): { situation: Situation; text: string }[] {
  if (industry) return exampleRows(industry, month, max);
  const per = [...OPEN_INDUSTRIES].map((k) => exampleRows(k, month, Math.ceil(max / 3)));
  const out: { situation: Situation; text: string }[] = [];
  for (let i = 0; i < Math.ceil(max / 3); i++)
    for (const rows of per) if (rows[i] && out.length < max) out.push(rows[i]);
  return out;
}

/** 상황 칩 순서: 이번 달 추천이 앞 (해자 2 "이번 달 만들 것"), 그다음 상황 표 순서 */
export function situationChips(
  industry: IndustryId | "",
  month: number,
): { situation: Situation; why?: string }[] {
  const picks = monthPicks(industry, month);
  const all = situationsFor(industry);
  return [...all]
    .sort(
      (a, b) => Number(picks.some((k) => k.id === b.id)) - Number(picks.some((k) => k.id === a.id)),
    )
    .map((x) => ({ situation: x, why: picks.find((k) => k.id === x.id)?.why }));
}

/**
 * 적은 글로 상황 짐작 (agent-create.md 3장 "적은 글에 휴무 · 오픈 등이 있으면 골라 둔 채 보여 줌"). 골라 두기만 하고 정하지는 않는다.
 * 순서 = 먼저 맞는 것 (회식 예약이 케이크 예약보다 앞, 휴무가 할인보다 앞).
 */
const GUESS: readonly [key: string, re: RegExp][] = [
  ["holiday", /휴무|휴업|휴진|쉬어요|쉽니다|쉬는 날/],
  ["vaccine", /접종|백신/],
  ["checkup", /검진\s*(?:안내|예약|접수|시작|받)/],
  ["hours", /진료\s*(?:시간|과목|안내)|점심\s*시간/],
  ["parking", /오시는\s*길|찾아오|주차/],
  ["staff", /의료진|원장님?\s*(?:소개|부임|합류)|새\s*원장/],
  [
    "tip",
    /(?:보관|관리|세탁|고르는|먹는|마시는|쓰는|사용|운동|하는)\s*(?:법|방법|요령|순서)|주의\s*(?:사항|할 점)|이용\s*(?:안내|방법)/,
  ],
  ["move", /이전|옮겨/],
  [
    "treatment",
    /시술|리프팅|토닝|레이저|필러|보톡스|임플란트|교정|라미네이트|도수|추나|라식|라섹|(?:관절|통증|여드름|아토피|탈모|비염)\s*(?:진료|치료|클리닉|관리)/,
  ],
  ["open", /오픈|개원|새로 열|개업|문을 열|문 열/],
  ["checkup", /검진/],
  ["group", /회식|단체/],
  ["order", /예약/],
  ["delivery", /배달|포장/],
  ["lunch", /점심|런치/],
  ["stamp", /스탬프|도장|적립/],
  ["welcome", /첫\s*방문|처음\s*오/],
  ["membership", /회원권|패키지|정액권|\d+\s*회권/],
  ["pt", /PT|피티/i],
  ["trial", /체험/],
  ["challenge", /챌린지/],
  ["timetable", /시간표/],
  ["price", /가격표|메뉴판|가격 안내/],
  ["sale", /할인|1\+1|%|세일|반값/],
  ["limited", /한정/],
  ["season", /한정|시즌|겨울|여름|연말|연초|크리스마스|새해/],
  ["new", /신메뉴|새로 나왔|출시|새 메뉴|시즌 음료/],
  ["class", /수업|클래스|반 열|반을 열/],
  ["goods", /원두|판매/],
];
/**
 * 손님 글과 맞지 않는 홍보 (2026-12-07 대표 에스테틱 "두피관리 할인 안내 … 연말 할인 50%": 글 AI 가 "정보 안내" · "첫 방문 할인"을 골라
 * 머리글 "정보 안내" · 문구 "첫 방문 50% 할인"이 나옴). 첫 방문 = 첫 방문이라는 말이 있을 때만, 정보 안내 = 할인 글이 아닐 때만
 */
export function refusesSituation(id: string, text: string): boolean {
  if (id.endsWith("-welcome")) return !/첫\s*방문|처음|신규|첫\s*이용|첫\s*고객/.test(text);
  // 2026-12-08 실서버: "얼굴 관리 정가 8만원에서 64,000원으로 할인" → "신규 관리 출시" · 문구 "신규 얼굴 관리" (말하지 않은 "신규")
  if (id.endsWith("-new"))
    return !/신규|신메뉴|새\s*(?:메뉴|관리|시술|음료|수업)|새로\s*(?:나|나온|출시|선보|시작)|출시|론칭|런칭|첫\s*선|new/i.test(
      text,
    );
  if (id.endsWith("-anniversary"))
    return !/기념|주년|어버이|스승의|크리스마스|성탄|연말|새해|설날|추석|발렌타인|화이트\s*데이|가정의\s*달|이벤트/.test(
      text,
    );
  // 2026-12-08 실서버: "단골 고객 감사 마스크팩 증정" → 정보 안내 — 주는 것 · 이벤트는 정보 안내가 아님
  if (id.endsWith("-tip"))
    return /할인|%|세일|1\+1|반값|증정|사은품|선물|이벤트|드려요|드립니다|무료/.test(text);
  return false;
}
export function guessSituation(industry: IndustryId | "", text: string): string | null {
  if (!industry || !text.trim()) return null;
  const ids = new Set(situationsFor(industry).map((s) => s.id));
  // 글에 할인이 없으면 할인 상황은 골라 두지 않는다 (P-029 A 후속 — 지어낸 할인)
  for (const [key, re] of GUESS)
    if (
      re.test(text) &&
      ids.has(`${industry}-${key}`) &&
      !fakesDiscount(`${industry}-${key}`, text) &&
      !refusesSituation(`${industry}-${key}`, text)
    )
      return `${industry}-${key}`;
  return null;
}
