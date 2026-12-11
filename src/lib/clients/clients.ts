/**
 * 관리 서비스 가게 (관리자가 맡은 가게). clients/{id}
 * 가게를 고르면 만들기 화면이 이 정보로 열리고, 그때 만든 홍보물에 clientId 가 붙는다.
 */
export type Client = {
  id: string;
  name: string;
  industry: string;
  area: string;
  phone: string;
  address: string;
  menu: string;
  colors: string;
  tone: string;
  note: string;
  /** 초대 링크로 연결한 사장님 계정 (없으면 "") */
  ownerUid: string;
  /** 아직 쓰지 않은 초대 코드 (없으면 "") */
  invite: string;
  /** 연결 코드를 써도 지우지 않음 (스토어 심사용 가게) */
  inviteReuse: boolean;
  /** 사장님이 앱에서 직접 등록한 가게 ("app") · 사이트에서 등록한 가게 ("web"), 담당자가 등록한 가게는 "" */
  source: "app" | "web" | "";
  /** 사장님이 앱에서 마지막으로 말한 때 · 담당자가 그 가게 화면을 마지막으로 본 때 */
  ownerAt?: string;
  seenAt?: string;
  createdAt: string;
  updatedAt: string;
};

/** 담당자가 아직 보지 않은 사장님 말이 있는 가게 */
export const waitsForStaff = (c: Pick<Client, "ownerAt" | "seenAt">): boolean =>
  Boolean(c.ownerAt) && (c.ownerAt ?? "") > (c.seenAt ?? "");

export const CLIENT_FIELDS = [
  "name",
  "industry",
  "area",
  "phone",
  "address",
  "menu",
  "colors",
  "tone",
  "note",
] as const;
export type ClientField = (typeof CLIENT_FIELDS)[number];
export type ClientInput = Record<ClientField, string>;

export const CLIENT_MAX: Record<ClientField, number> = {
  name: 40,
  industry: 20,
  area: 40,
  phone: 30,
  address: 80,
  menu: 600,
  colors: 60,
  tone: 80,
  note: 600,
};
export const EMPTY_CLIENT: ClientInput = {
  name: "",
  industry: "",
  area: "",
  phone: "",
  address: "",
  menu: "",
  colors: "",
  tone: "",
  note: "",
};

/** 고른 가게 (관리자 브라우저) */
export const CLIENT_COOKIE = "promo_client";
export const CLIENT_ID = /^[A-Za-z0-9_-]{6,40}$/;

/** 칸마다 앞뒤 공백을 자르고 한도로 줄인다 */
export function cleanClient(v: Partial<Record<ClientField, unknown>>): ClientInput {
  const out = { ...EMPTY_CLIENT };
  for (const k of CLIENT_FIELDS)
    out[k] = typeof v[k] === "string" ? (v[k] as string).trim().slice(0, CLIENT_MAX[k]) : "";
  return out;
}

/** 가게의 대표 색 · 말투를 만들기 화면의 디자인 요청 한 줄로 */
export function clientWish(c: Pick<ClientInput, "colors" | "tone">): string {
  return [c.colors && `대표 색 ${c.colors}`, c.tone && `느낌 ${c.tone}`].filter(Boolean).join(", ");
}

export type MenuItem = { name: string; price: string };
const PRICE_END = /([\d][\d,]*\s*원)\s*$/;
const PRICE_ANY = /\d[\d,]*\s*원/;
const compact = (s: string) => s.replace(/\s+/g, "");

/** 메뉴 · 가격 칸 (줄마다 "딸기 라떼 6,500원") → 이름 · 가격. 가격이 없는 줄은 뺀다 */
export function parseMenu(menu: string): MenuItem[] {
  return menu
    .split("\n")
    .map((line) => line.trim())
    .flatMap((line) => {
      const m = line.match(PRICE_END);
      if (!m) return [];
      const name = line
        .slice(0, m.index)
        .replace(/[\s:·\-–—|]+$/, "")
        .trim();
      return name ? [{ name, price: m[1].replace(/\s+/g, "") }] : [];
    });
}

/** 글에 가게 메뉴 이름이 있고 가격이 없으면 그 메뉴의 가격 줄을 덧붙인다 (가격을 다시 묻지 않게) */
export function withMenuPrices(text: string, items: readonly MenuItem[]): string {
  if (!text.trim() || PRICE_ANY.test(text)) return text;
  const said = compact(text);
  const hit = items.filter((i) => said.includes(compact(i.name)));
  return hit.length ? `${text}\n${hit.map((i) => `${i.name} ${i.price}`).join("\n")}` : text;
}
