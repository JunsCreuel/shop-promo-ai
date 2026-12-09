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
  createdAt: string;
  updatedAt: string;
};

export const CLIENT_FIELDS = ["name", "industry", "area", "phone", "address", "menu", "colors", "tone", "note"] as const;
export type ClientField = (typeof CLIENT_FIELDS)[number];
export type ClientInput = Record<ClientField, string>;

export const CLIENT_MAX: Record<ClientField, number> = { name: 40, industry: 20, area: 40, phone: 30, address: 80, menu: 600, colors: 60, tone: 80, note: 600 };
export const EMPTY_CLIENT: ClientInput = { name: "", industry: "", area: "", phone: "", address: "", menu: "", colors: "", tone: "", note: "" };

/** 고른 가게 (관리자 브라우저) */
export const CLIENT_COOKIE = "promo_client";
export const CLIENT_ID = /^[A-Za-z0-9_-]{6,40}$/;

/** 칸마다 앞뒤 공백을 자르고 한도로 줄인다 */
export function cleanClient(v: Partial<Record<ClientField, unknown>>): ClientInput {
  const out = { ...EMPTY_CLIENT };
  for (const k of CLIENT_FIELDS) out[k] = typeof v[k] === "string" ? (v[k] as string).trim().slice(0, CLIENT_MAX[k]) : "";
  return out;
}

/** 가게의 대표 색 · 말투를 만들기 화면의 디자인 요청 한 줄로 */
export function clientWish(c: Pick<ClientInput, "colors" | "tone">): string {
  return [c.colors && `대표 색 ${c.colors}`, c.tone && `느낌 ${c.tone}`].filter(Boolean).join(", ");
}
