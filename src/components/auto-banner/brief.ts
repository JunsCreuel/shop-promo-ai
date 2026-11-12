import { PURPOSES, SIZE_SHORT, type Purpose, type ShopInput } from "./options";

/**
 * 만들기 입력 양식 (2026-10-27 사용자 지시: 한 줄 입력 대신 후커블처럼 칸마다 나눈 양식).
 * 양식 값을 정리해 분석 AI 에게 보낼 글(briefText)로 만든다. 서버(fill.ts)와 화면이 같이 쓴다.
 */

export const INDUSTRIES = [
  { id: "skin", label: "피부·에스테틱" },
  { id: "nail", label: "네일·속눈썹·왁싱" },
  { id: "hair", label: "헤어" },
  { id: "food", label: "음식점" },
  { id: "cafe", label: "카페·디저트·베이커리" },
  { id: "fitness", label: "헬스·필라테스·요가" },
  { id: "clinic", label: "병원·한의원·치과" },
  { id: "academy", label: "학원·교육" },
  { id: "store", label: "꽃집·옷가게·소품" },
  { id: "etc", label: "기타" },
] as const;
export type IndustryId = (typeof INDUSTRIES)[number]["id"];

export type Brief = {
  industry: IndustryId | "";
  /** 알릴 내용 (이벤트·장점·대표 메뉴 등 자유롭게) */
  content: string;
  address: string;
  /** 배너에 넣고 싶은 것: 사람·동물·물건 등 (선택, 마무리 렌더가 소품 자리에 그려 넣음) */
  model: string;
};
export const EMPTY_BRIEF: Brief = { industry: "", content: "", address: "", model: "" };
export const CONTENT_MAX = 800;
export const MODEL_MAX = 80;

const won = (p: string) => (/^\d[\d,]*$/.test(p.trim()) ? `${p.trim()}원` : p.trim());

/** 분석 AI 에게 보낼 글 (서버 한도 1600자 안) */
export function briefText(shop: ShopInput, b: Brief, purpose: Purpose, sizeId: string): string {
  const lines: string[] = [];
  const add = (label: string, v: string) => v.trim() && lines.push(`${label}: ${v.trim()}`);
  add("가게 이름", shop.name);
  add("업종", INDUSTRIES.find((i) => i.id === b.industry)?.label ?? "");
  add("만들 것", SIZE_SHORT[sizeId] ?? "");
  add("알릴 것", PURPOSES.find((p) => p.id === purpose)?.label ?? "");
  add("알릴 내용", b.content.slice(0, CONTENT_MAX));
  const menus = shop.menus.filter((m) => m.name.trim()).map((m) => [m.name.trim(), won(m.price)].filter(Boolean).join(" "));
  add("메뉴·가격", menus.join(", "));
  add("혜택", shop.benefit);
  add("기간", shop.period);
  add("전화", shop.phone);
  add("주소", b.address);
  add("배너에 넣고 싶은 것", b.model.slice(0, MODEL_MAX));
  return lines.join("\n").slice(0, 1600);
}

/** 만들기 전에 꼭 있어야 하는 칸 (없으면 그 칸 이름) */
export function missingOf(shop: ShopInput, b: Brief): string[] {
  const out: string[] = [];
  if (!shop.name.trim()) out.push("가게 이름");
  if (!b.industry) out.push("업종");
  if (!b.content.trim()) out.push("알릴 내용");
  return out;
}
