import { EMPTY_BRIEF, WEB_KEYS, type Brief, type IndustryId } from "../brief";
import { EMPTY_SHOP, type Purpose, type ShopInput } from "../options";
import { formFor, situationById, situationGoods } from "../situations";
import { isWebEventId } from "../webEvents";
import { carryFrom, mergeCarry, priceLiteral, type BoundKey, type Carry } from "./carryOver";
import { isRequest, type Understood } from "./understandCheck";
import type { Contact } from "../fullEngine";
import { isWebGoods, webGuess, webItemGuess } from "./webFlow";
import { wantsAuto } from "./autoFill";
import { guessSituation, refusesSituation } from "./chatFlow";
import { amount, cutLine, priceCut } from "../priceCut";

/**
 * 대화형 만들기에서 값이 바뀌는 판단 (P-029 A, 2026-12-01 손님 시험 10가지에서 찾은 결함 1~5).
 * 화면(CreateChat)은 이 결과를 주문서에 넣기만 한다 — 판단을 여기 모아 시험으로 지킨다.
 */

/** "자동 생성"에서 빈칸을 먼저 채울 사실 (글에 있던 값만) */
export type Facts = {
  menuName?: string;
  price?: string;
  was?: string;
  date?: string;
  benefit?: string;
  people?: string;
  said?: string;
};
/** 글 AI 가 읽은 값 → 사실. 정가 → 판매가를 말했으면 메뉴 가격 = 판매가, 혜택 = "정가 → 판매가" (포스터 글 정리 draftFrom 이 정가 줄 긋기로 나눔, P-029 A 후속 3) */
export function factsOf(u: Understood, text: string): Facts {
  const cut = priceCut([text]);
  const f: Facts = {
    menuName: u.menuName,
    price: cut ? String(amount(cut.now)) : u.price,
    was: cut ? String(amount(cut.was)) : undefined,
    date: u.date ?? Object.values(u.extra ?? {}).find((v) => /\d{1,2}\s*월/.test(v)),
    // 할인율과 정가를 같이 말하면 둘 다 (2026-12-07 "기존가 13만원 … 50% 할인해 65,000원": 정가가 빠지고 그림이 "정가 65,000원"을 지어냄)
    benefit: cut
      ? u.benefit && !priceCut([u.benefit]) && !onlyPrices(u.benefit, cut)
        ? `${u.benefit} · ${cutLine(cut)}`
        : cutLine(cut)
      : u.benefit,
    people: u.people,
    said: text,
  };
  return Object.fromEntries(Object.entries(f).filter(([, v]) => v)) as Facts;
}

const WON = /(\d[\d,]*)\s*(만)?\s*원/g;
const PRICE_WORDS =
  /기존\s*가격?|정가|정상\s*가격?|원래\s*가격?|원가|평소\s*가격?|판매\s*가격?|할인\s*가격?|특가|가격|→|->|에서|으로|[\s·,:()~]/g;
/**
 * 혜택 글이 정가 · 판매가를 다시 말한 것뿐인가 ("정가 80,000원") — 그러면 금액 쌍 줄 하나만 쓴다
 * (2026-12-08 대표: 확인 카드 "혜택과 기간"이 "정가 80,000원 · 80,000원 → 64,000원"으로 정가가 두 번)
 */
function onlyPrices(benefit: string, cut: { was: string; now: string }): boolean {
  const said = [amount(cut.was), amount(cut.now)];
  const nums = [...benefit.matchAll(WON)].map((m) => amount(m[1]) * (m[2] ? 10_000 : 1));
  if (!nums.length || !nums.every((n) => said.includes(n))) return false;
  return benefit.replace(WON, "").replace(PRICE_WORDS, "") === "";
}

/** 홍보에 어울리는 상품 (잠긴 상품이면 포스터) */
export function recGoods(situationId: string, sizeLock: (id: string) => string | null): string {
  const rec = situationGoods(situationId);
  return sizeLock(rec) ? "a2" : rec;
}
const sameGoods = (size: string) => (size === "sns45" ? "sns" : size);

/**
 * 홍보를 고른 뒤 상품 (P-029 A 5): 바꿀 때만 새 상품, 아니면 null.
 * 손님이 고른 상품은 그대로 — 이 화면에서 고른 적이 있거나(touched), 지금 상품이 앞 홍보의 추천과 다르면 (새로 불러와도 알 수 있게 값으로 판단).
 * 바꾸면 화면은 무엇에서 무엇으로 바꿨는지 보여 준다 (말없이 바꾸지 않음).
 */
export function goodsAfterPick(
  prevSituation: string | undefined,
  nextSituation: string,
  size: string,
  touched: boolean,
  sizeLock: (id: string) => string | null,
): string | null {
  if (touched) return null;
  if (prevSituation && sameGoods(size) !== recGoods(prevSituation, sizeLock)) return null;
  const rec = recGoods(nextSituation, sizeLock);
  return rec === sameGoods(size) ? null : rec;
}

/**
 * 새로 만들기 (P-029 A 1): 업종 · 홍보 · 적은 값 · 가게 이름을 비운다. 주소 · 전화는 그대로,
 * 가게 이름은 마이페이지 이름으로 돌아간다 (대화의 "아는 정보" 줄과 확인 카드에 보임).
 */
export function freshStart(
  brief: Brief,
  shop: ShopInput,
  profileName: string,
): { brief: Brief; shop: ShopInput } {
  return {
    brief: { ...EMPTY_BRIEF, address: brief.address },
    shop: { ...EMPTY_SHOP, name: profileName.trim(), phone: shop.phone },
  };
}

/**
 * 그림에 넣을 전화 · 주소 = 확인 카드 "전화 · 주소" 줄에 보이는 값 그대로 (P-029 C, 2026-12-01 손님 시험: 마이페이지에 저장된 전화·주소가
 * 카드에 안 보인 채 그림에 들어감). 카드 값만 — 주문 뒤 글 AI 가 채운 전화는 쓰지 않는다. 둘 다 비면 null (그림 글에서 빠짐).
 */
export function contactOf(
  shop: Pick<ShopInput, "phone">,
  brief: Pick<Brief, "address">,
): Contact | null {
  const c = { phone: shop.phone.trim(), address: brief.address.trim() };
  return c.phone || c.address ? c : null;
}
/** 카드 "전화 · 주소" 줄 값 */
export function contactRow(c: Contact | null): string {
  return c ? [c.phone, c.address].filter(Boolean).join(" · ") : "";
}

/** 부탁 말 ("포스터 만들어 주세요" · "배너 만들어 줘") — 만들 것 낱말까지 (문장 끝에서만) */
const ASK =
  /\s*(?:(?:포스터|전단지?|웹\s*배너|배너|인스타(?:\s*피드)?|피드|홍보물)(?:\s*(?:를|을|로|으로))?\s*)?(?:하나\s*)?(?:만들고\s*싶어요?|만들어\s*(?:줘|주세요|주실래요?|주라)|만들래요?|부탁(?:해요|합니다|드려요)?)\s*(?=[.!?~\n]|$)/g;
/**
 * 부탁 글을 넣을 글로 (P-029 A 후속 2, 2026-12-01 운영 시험: 부탁 글 뒤 "그 밖의 홍보"를 고르면 넣을 글이 없어 대화가 빈 첫 화면으로 돌아감).
 * 표의 틀이 없으니 손님 글에서 부탁 말 · 가게 이름(따로 칸이 있음)만 빼고 그대로 쓴다 — 지어 넣지 않음.
 */
export function requestBody(text: string, shopName: string): string {
  if (wantsAuto(text)) return "";
  // 끝에 만들 것 낱말만 남은 글 ("… 내렸어요 포스터")도 뺀다 (P-029 A 후속 3)
  let t = text
    .replace(ASK, "")
    .replace(
      /\s*(?:포스터|전단지?|웹\s*배너|배너|인스타(?:\s*피드)?|피드|홍보물)\s*[.!~]*\s*$/,
      "",
    );
  const name = shopName.trim();
  if (name) t = t.split(name).join(" ");
  t = t
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s.,!~]+|[\s.,!~]+$/g, "")
    .trim();
  // 쓰임새 말은 포스터 문구가 아니다 (2026-12-07 대표 시험 "에스테틱에 사용할 포스터 만들어줘" → 포스터 문구가 "에스테틱에 사용할")
  t = t
    .replace(USE_LEAD, "")
    .replace(USE_TAIL, "")
    .replace(/\s*(?:홍보\s*)?용$/, "")
    .trim();
  if (USE_ONLY.test(t)) return "";
  // 앞에 붙인 업종 낱말은 포스터 문구가 아니다 ("에스테틱 등 관리 60분" — 카페는 "카페 온도"처럼 이름일 때가 많아 그대로)
  return t.replace(
    /^(?:에스테틱|피부\s*관리실|음식점|식당|헬스장|병원|치과|한의원|피부과|정형외과)\s+(?=\S.{3,})/,
    "",
  );
}
const PLACE_WORD =
  "(?:우리\\s*)?(?:가게|매장|샵|에스테틱|피부\\s*관리실|음식점|식당|헬스장|병원|치과|한의원|피부과|정형외과|카페)";
/** 앞의 "에스테틱에 · 우리 가게에서 · 카페용" (업종 · 가게 낱말 + 조사) */
const USE_LEAD = new RegExp(`^${PLACE_WORD}(?:에서|에|용으로|용|의)(?:\\s+|$)`);
/** 업종 · 가게 낱말만 남음 ("카페 홍보용" → "카페") */
const USE_ONLY = new RegExp(`^${PLACE_WORD}$`);
/** 끝의 "(…에) 사용할 · 쓸 · 붙일 · 홍보할" */
const USE_TAIL = /\s*(?:에서|에)?\s*(?:사용할|사용하는|쓸|쓰는|붙일|걸|올릴|돌릴|홍보할|홍보하는)$/;

const isTip = (situationId: string) => situationId.endsWith("-tip");
/** 알려 주는 이야기를 제목과 알릴 줄로 ("니트 세탁법: 찬물에 손세탁, 뉘여서 말리기"). 나눌 곳이 없거나 줄이 길면 제목만 */
export function storyParts(body: string): { head: string; tips: string } {
  const m = /^(.{2,30}?)(?::(?!\d)|\.\s|\n)\s*(\S[\s\S]*)$/.exec(body.trim());
  const lines = (m?.[2] ?? "")
    .split(/\r?\n|,(?!\d)\s*|\s*·\s*|\.\s+/)
    .map((l) => l.trim().replace(/\.$/, ""))
    .filter(Boolean);
  return m && lines.length <= 6 && lines.every((l) => l.length <= 30)
    ? { head: m[1].trim(), tips: lines.join("\n") }
    : { head: body.trim(), tips: "" };
}
/** 부탁 글에서 포스터 문구로 쓸 말 (정보 안내는 알릴 줄을 뺀 제목만) */
export function requestLine(text: string, shopName: string, situationId: string): string {
  const body = requestBody(text, shopName);
  return isTip(situationId) ? storyParts(body).head : body;
}

export type UnderstandCtx = {
  brief: Pick<Brief, "industry" | "situation" | "extra">;
  shop: Pick<ShopInput, "menus" | "benefit" | "period">;
  size: string;
  sizeLock: (id: string) => string | null;
  goodsTouched: boolean;
  /** 앞서 뒤 칸에 옮겨 둔 값 (mergeCarry prev) */
  carried: Carry;
  /** 손님이 "직접 쓸게요"로 쓴 글 — 부탁 글로 보지 않는다 */
  ownWords?: boolean;
};

export type UnderstandPlan = {
  brief: Partial<Brief>;
  shop: Partial<ShopInput>;
  purpose?: Purpose;
  /** 바꿀 상품 */
  size?: string;
  /** 손님이 글에 상품을 말함 (그 뒤로는 홍보를 바꿔도 상품을 다시 고르지 않음) */
  goodsSaid: boolean;
  /** 추천으로 바꾼 상품 — 화면에 보인다 */
  goodsSwap?: { from: string; to: string };
  /** 규칙 + 글 AI 값 */
  carry: Carry;
  /** 글 AI 만 들은 값 — 홍보를 아직 모르면 채우지 않고 들고 있다가 홍보를 고를 때 규칙 값 위에 얹는다 */
  heard: Carry;
  /** 이번에 뒤 칸에 채웠으면 그 결과 (홍보를 모르면 null) */
  merged: { filled: BoundKey[] } | null;
  /** 홍보물에 넣을 글이 아니라 부탁: web = 웹배너 차례로, auto = 표의 틀로 ("자동 생성"와 같은 길) */
  request: "web" | "auto" | null;
  facts?: Facts;
  /** 웹배너 파는 상품을 글 낱말로 짐작해 채움 — 화면은 "○○ 맞나요?"로 확인 (P-029 A 후속) */
  itemGuess?: string;
};

/**
 * 첫 말풍선("무엇을 알릴까요?"의 답) — 손님이 처음 쓴 글 그대로 (P-029 A 후속, 2026-12-01 운영 시험: "알아서" 틀 답을 받으면 첫 말풍선이 "3개월 회원권 할인"으로 덮임).
 * firstWords = 부탁 글을 틀로 채워 넣을 글이 바뀌었을 때 손님이 처음 쓴 글.
 */
export function contentBubble(s: {
  content: string;
  skipped: boolean;
  autoOn: boolean;
  request?: string;
  webAsk?: string | null;
  firstWords?: string | null;
}): string {
  if (s.skipped) return s.autoOn ? (s.request ?? "자동 생성") : (s.webAsk ?? "해당 없음");
  return s.firstWords ?? s.content;
}

/** 글 AI 가 읽은 값(u)을 주문서 변경분으로 — 이미 적은 칸은 그대로, 지어 넣지 않음 */
export function planUnderstood(u: Understood, text: string, q: UnderstandCtx): UnderstandPlan {
  const brief: Partial<Brief> = {};
  const goodsSaid = Boolean(u.goods && !q.sizeLock(u.goods));
  // 웹배너면 업종 · 가게 홍보는 넣지 않는다 (이벤트는 웹배너 차례에서 고름, P-028 C)
  const webNext = isWebGoods(goodsSaid ? u.goods : q.size);
  let industry: IndustryId | "" = q.brief.industry;
  let sitId = webNext ? "" : q.brief.situation;
  // 글에서 읽은 업종이 지금 업종을 이긴다 (P-029 A 1 — 서버가 글에 그 업종 낱말이 있을 때만 바꿔 보냄). 앞 업종의 홍보는 비운다
  if (!webNext && u.industry && u.industry !== industry) {
    industry = brief.industry = u.industry;
    if (sitId && situationById(sitId)?.industry !== industry) sitId = brief.situation = "";
  }
  let purpose: Purpose | undefined;
  let size: string | undefined;
  let goodsSwap: UnderstandPlan["goodsSwap"];
  // 방법 · 요령을 알려 주는 이야기는 업종과 상관없어도 정보 안내 (글 AI 는 "카페의 니트 세탁법"에 맞는 홍보가 없다고 봄)
  // 글 AI 가 고른 홍보도 글과 맞지 않으면 버리고 글 낱말로 다시 짐작한다
  const aiSit = u.situation && !refusesSituation(u.situation, text) ? u.situation : "";
  const guess = aiSit || !industry ? "" : (guessSituation(industry, text) ?? "");
  const heardSit = aiSit || (isTip(guess) || u.situation ? guess : "");
  const x = !webNext && !sitId && heardSit ? situationById(heardSit) : undefined;
  if (x && (!industry || x.industry === industry)) {
    sitId = brief.situation = x.id;
    if (!industry) industry = brief.industry = x.industry;
    purpose = x.purpose;
    const next = goodsSaid
      ? null
      : goodsAfterPick(undefined, x.id, q.size, q.goodsTouched, q.sizeLock);
    if (next) {
      size = next;
      goodsSwap = { from: q.size, to: next };
    }
  }
  if (goodsSaid) size = u.goods;

  const form = webNext ? formFor(undefined, "") : formFor(situationById(sitId), industry);
  // 글 AI 가 날짜 · 인원을 상황 칸으로만 줘도 날짜 · 인원으로 (글과 묶이게 — P-029 A 4: "다음 주 월요일"을 고쳐도 글이 그대로였음)
  const dateField =
    form.extras.find((f) => f.date && f.required) ?? form.extras.find((f) => f.date);
  const heard: Carry = {
    ...(u.menuName ? { menuName: u.menuName, nameText: u.menuName } : {}),
    ...(u.price ? { price: u.price, priceText: priceLiteral(text, u.price) } : {}),
    ...(u.benefit ? { benefit: u.benefit } : {}),
    ...(u.date
      ? { date: u.date }
      : dateField && u.extra?.[dateField.key]
        ? { date: u.extra[dateField.key] }
        : {}),
    ...(u.people ? { people: u.people } : u.extra?.people ? { people: u.extra.people } : {}),
  };
  // 규칙으로 읽은 값 위에 글 AI 값 — 같은 규칙(이미 적은 칸은 그대로 · 알릴 내용과 묶기)
  const carry: Carry = { ...carryFrom(sitId || undefined, text), ...heard };
  // 홍보를 알기 전에는 채우지 않는다 (fillWith 와 같은 규칙 — 날짜가 혜택·기간의 기간으로 들어가지 않게). 웹배너는 날짜 = 기간이라 채움
  const canFill = webNext || Boolean(sitId);
  const m = canFill ? mergeCarry(carry, q.carried, q.shop, q.brief.extra, form) : null;
  const extra = { ...(m?.extra ?? q.brief.extra) };
  let extraTouched = Boolean(m?.extra);
  for (const [k, v] of Object.entries(canFill && !webNext ? (u.extra ?? {}) : {})) {
    if ((extra[k] ?? "").trim()) continue;
    extra[k] = v;
    extraTouched = true;
  }
  if (!webNext && isTip(sitId) && !(extra.tips ?? "").trim()) {
    const { tips } = storyParts(requestBody(text, u.shopName ?? ""));
    if (tips) {
      extra.tips = tips;
      extraTouched = true;
    }
  }
  let itemGuess: string | undefined;
  if (webNext) {
    // 글에 적은 상품 이름 = 파는 상품 (두 번 묻지 않기). 글 AI 가 못 읽었으면 글 낱말로 짐작해 채우고 확인만 (P-029 A 후속)
    if (!(extra[WEB_KEYS.item] ?? "").trim()) {
      const item = u.menuName?.slice(0, 40) || (itemGuess = webItemGuess(text));
      if (item) {
        extra[WEB_KEYS.item] = item;
        extraTouched = true;
      }
    }
    // 올릴 곳 · 이벤트 낱말 (P-029 A 3)
    const g = webGuess(text);
    if (g.place && !extra[WEB_KEYS.place]) {
      extra[WEB_KEYS.place] = g.place;
      extraTouched = true;
    }
    if (g.event && !isWebEventId(q.brief.situation)) brief.situation = g.event;
  }
  if (extraTouched) brief.extra = extra;
  // 이번 글에 적은 가게 이름이 먼저 (예전 프로필 이름보다)
  const shop: Partial<ShopInput> = {
    ...(m?.shop ?? {}),
    ...(u.shopName ? { name: u.shopName } : {}),
  };
  // 홍보물에 넣을 글이 아니라 부탁("오픈 이벤트 포스터 만들고 싶어")이면 그 글을 넣지 않는다 (2026-11-29 운영 시험: 부탁 글이 그대로 알릴 내용이 됐음)
  const request = !q.ownWords && isRequest(text) ? (webNext ? "web" : "auto") : null;
  if (request) brief.content = "";
  const facts = request === "auto" ? factsOf(u, text) : undefined;
  return {
    brief,
    shop,
    purpose,
    size,
    goodsSaid,
    goodsSwap,
    carry,
    heard,
    merged: m ? { filled: m.filled } : null,
    request,
    facts,
    itemGuess,
  };
}
