import { MENU_MAX, type MenuKind } from "@/lib/auto/menuBoard";

/**
 * 주문서 → 메뉴판으로 넘기는 값 (2026-11-25 컨설팅 P0-2: 카페 · 소금길 빵집 · 아메리카노 4,500원을 적고 메뉴판을 누르면
 * "음식점 차림표" · 빈 상호 · 메뉴 0개로 열렸다). 주소 뒤 글(?shop=…&kind=…&m=이름|가격;…)로 넘겨 서버 화면이 처음부터 채워 그린다.
 */
export type MenuHandoff = {
  kind: MenuKind;
  shop: string;
  menus: { name: string; price: string }[];
};

const clean = (t: string, max: number) => t.replace(/[|;]/g, " ").trim().slice(0, max);

export function menuHandoffQuery(h: MenuHandoff): string {
  const m = h.menus
    .filter((x) => x.name.trim())
    .slice(0, MENU_MAX)
    .map((x) => `${clean(x.name, 24)}|${clean(x.price, 14)}`)
    .join(";");
  const q = new URLSearchParams({
    kind: h.kind,
    ...(h.shop.trim() ? { shop: clean(h.shop, 30) } : {}),
    ...(m ? { m } : {}),
  });
  return q.toString();
}

/** 주소 뒤 글 → 넘긴 값 (모양이 틀린 것은 버림, 아무것도 없으면 null) */
export function readMenuHandoff(p: {
  kind?: string | string[];
  shop?: string | string[];
  m?: string | string[];
}): MenuHandoff | null {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const kind: MenuKind = one(p.kind) === "cafe" ? "cafe" : "food";
  const shop = clean(one(p.shop), 30);
  const menus = one(p.m)
    .split(";")
    .map((s) => s.split("|"))
    .map(([name = "", price = ""]) => ({
      name: name.trim().slice(0, 24),
      price: price.trim().slice(0, 14),
    }))
    .filter((x) => x.name)
    .slice(0, MENU_MAX);
  if (!one(p.kind) && !shop && !menus.length) return null;
  return { kind, shop, menus };
}
