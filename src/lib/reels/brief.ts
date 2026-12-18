import { plain } from "./plan";
import { INFO_LABEL, industryRule, type ReelIndustry } from "./refs";

/** 홍보 목적 = 보고 나서 손님이 할 일 */
export const GOALS = {
  book: { label: "예약 받기", word: "예약", info: "예약 정보", until: "예약 마감", channel: "예약 방법", ask: "예약은 어디로 받으세요?" },
  order: { label: "주문 받기", word: "주문", info: "주문 정보", until: "주문 마감", channel: "주문 방법", ask: "주문은 어디로 받으세요?" },
  visit: { label: "매장 방문", word: "", info: "홍보 정보", until: "기간", channel: "가게 위치", ask: "가게 위치를 어떻게 안내할까요?" },
  news: { label: "새 소식", word: "", info: "홍보 정보", until: "기간", channel: "", ask: "" },
} as const;
export type Goal = keyof typeof GOALS;
export const GOAL_IDS = Object.keys(GOALS) as Goal[];

export type Brief = {
  industry: ReelIndustry;
  goal: Goal;
  shop: string;
  /** 상품 · 서비스 이름 */
  product: string;
  /** "1호 32,000원" */
  price: string;
  /** 가격이 여러 줄일 때 영상에 넣을 줄 (0부터) */
  priceLine?: number;
  /** "12월 20일" 또는 "12월 20일까지" */
  until: string;
  /** 예약 · 주문을 받는 곳 ("DM", "네이버 예약", 전화번호). 적지 않았으면 영상에 넣지 않는다 */
  contact: string;
  address: string;
  hours: string;
  /** 그 밖에 알릴 내용 (인스타 글에 쓴다) */
  notice: string;
  /** 가격 · 기간을 어디에 보일지. 없으면 영상과 게시글 모두 (예전 작업) */
  show?: Show;
};
/** 가격 · 기간 노출 */
export const SHOWS = { post: "게시글에만 표시", video: "영상에만 표시", both: "영상과 게시글 모두", none: "표시 안 함" } as const;
export type Show = keyof typeof SHOWS;
export const SHOW_IDS = Object.keys(SHOWS) as Show[];
const hide = (b: Brief): Brief => ({ ...b, price: "", until: "" });
/** 영상에 쓰는 정보: 가격 · 기간을 게시글에만 두거나 빼면 영상에서 뺀다 */
export const forVideo = (b: Brief): Brief => (b.show === "post" || b.show === "none" ? hide(b) : b);
/** 게시글에 쓰는 정보 */
export const forPost = (b: Brief): Brief => (b.show === "video" || b.show === "none" ? hide(b) : b);
export const emptyBrief = (): Brief => ({ industry: "cafe", goal: "book", shop: "", product: "", price: "", until: "", contact: "", address: "", hours: "", notice: "" });

const line = (v: string) => v.replace(/\s+/g, " ").trim();
const untilLine = (v: string) => (line(v) && !/(까지|동안|부터)$/.test(line(v)) ? `${line(v)}까지` : line(v));

/** 받침에 맞춘 로 / 으로 (알파벳은 읽는 소리로) */
export function byWay(word: string): string {
  const last = word.slice(-1);
  const code = last.charCodeAt(0) - 0xac00;
  if (code >= 0 && code < 11172) return `${word}${[0, 8].includes(code % 28) ? "로" : "으로"}`;
  return `${word}${/[mnMN0136]/.test(last) ? "으로" : "로"}`;
}

/** 손님이 할 일 한 줄. 접수처를 모르면 접수처 없이 */
export function actionLine(b: Brief): string {
  const { word } = GOALS[b.goal];
  const until = untilLine(b.until);
  const contact = line(b.contact);
  if (!word) return [until, b.goal === "visit" ? line(b.address) : contact].filter(Boolean).join(" · ");
  if (!contact) return until ? `${until} ${word}` : "";
  const way = contact.includes(word) ? contact : /\d{3,4}-?\d{4}$/.test(contact) ? `${word} ${contact}` : `${byWay(contact)} ${word}`;
  return [until, way].filter(Boolean).join(" ");
}

export const headline = (b: Brief) => {
  const { word } = GOALS[b.goal];
  const product = line(b.product);
  return product && word && !product.includes(word) ? `${product} ${word}` : product;
};
export const factsOf = (b: Brief) => {
  const prices = b.price.split("\n").map(line).filter(Boolean);
  return { shop: line(b.shop), product: line(b.product), headline: headline(b), price: prices[b.priceLine ?? 0] ?? prices[0] ?? "", morePrices: prices.length > 1, until: untilLine(b.until), action: actionLine(b) };
};

export type Missing = { key: keyof Brief; label: string; ask: string };
/** 담당자에게만 보이는 빠진 정보 (영상에는 임시 문구를 넣지 않는다) */
export function missingOf(b: Brief): Missing[] {
  const goal = GOALS[b.goal];
  const out: Missing[] = [];
  if (!line(b.shop)) out.push({ key: "shop", label: "가게 이름", ask: "가게 이름은 어떻게 표기할까요?" });
  if (!line(b.product)) out.push({ key: "product", label: "상품명", ask: "어떤 상품을 알릴까요?" });
  if (goal.word && !line(b.contact)) out.push({ key: "contact", label: goal.channel, ask: goal.ask });
  if (b.goal === "visit" && !line(b.address)) out.push({ key: "address", label: goal.channel, ask: goal.ask });
  return out;
}

export const priceLines = (b: Pick<Brief, "price">) => b.price.split("\n").map(line).filter(Boolean);

/** 적은 사실만 모은 글 (지어낸 숫자 · 접수처를 가려낼 때 비교) */
export const briefText = (b: Brief) => [b.shop, b.product, b.price, b.until, b.contact, b.address, b.hours, b.notice].join(" ");

/** 인스타에 올릴 글: 적은 사실만 */
export function briefPost(all: Brief): string {
  const b = forPost(all);
  const f = factsOf(b);
  const info = [f.price && `${INFO_LABEL.price}: ${b.price.split("\n").map(line).filter(Boolean).join(" · ")}`, f.action && `${GOALS[b.goal].word || "안내"}: ${f.action}`, line(b.address) && `${INFO_LABEL.address}: ${line(b.address)}`, line(b.hours) && `${INFO_LABEL.hours}: ${line(b.hours)}`];
  const tags = [f.shop, f.product, ...industryRule(b.industry).label.split("·")].map((t) => `#${plain(t).replace(/[^0-9A-Za-z가-힣_]/g, "")}`).filter((t) => t.length > 1 && t.length <= 20);
  return [f.headline, b.notice.trim(), info.filter(Boolean).join("\n"), [...new Set(tags)].join(" ")].filter(Boolean).join("\n\n");
}
