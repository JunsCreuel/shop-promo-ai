import { EMPTY_BRIEF, type Brief } from "./brief";
import { EMPTY_SHOP, type ShopInput } from "./options";

/**
 * 주문서 초안 보관 (2026-11-25 컨설팅 P0-2): 주문서를 쓰다 메뉴판·쿠폰 같은 다른 화면에 갔다가 뒤로 오면 빈 주문서였다.
 * 탭 보관함(sessionStorage)에만 두고 서버로는 보내지 않는다. 탭을 닫으면 사라진다. 사진(브라우저 안 주소, 큼)은 넣지 않는다.
 */
export type FormDraft = { v: 1; shop: ShopInput; brief: Brief; mode: "shop" | "personal" };

const KEY = "promo:create-draft";

function store(): Storage | null {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null;
  }
}

export function saveFormDraft(shop: ShopInput, brief: Brief, mode: "shop" | "personal"): void {
  try {
    store()?.setItem(KEY, JSON.stringify({ v: 1, shop: { ...shop, photo: null }, brief, mode } satisfies FormDraft));
  } catch {
    // 보관함이 꽉 찼거나 막혀 있으면 저장 없이
  }
}

/** 저장된 초안 (없거나 모양이 다르면 null). 빠진 칸은 빈 값으로 채운다 */
export function readFormDraft(): FormDraft | null {
  try {
    const raw = store()?.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<FormDraft>;
    if (d.v !== 1 || !d.shop || !d.brief) return null;
    return { v: 1, shop: { ...EMPTY_SHOP, ...d.shop, photo: null }, brief: { ...EMPTY_BRIEF, ...d.brief }, mode: d.mode === "personal" ? "personal" : "shop" };
  } catch {
    return null;
  }
}
