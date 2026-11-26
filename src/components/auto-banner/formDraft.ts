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

/**
 * 로그인 전 "만들기" → 로그인 → /create 로 돌아오기 (P-013 ①, 2026-11-26 대표 승인 P-012 ③).
 * 초안은 위 탭 보관함에 그대로 남고, 돌아오면 2단계("만들기" 버튼이 있는 화면)부터 연다. 표시는 탭 보관함에 두고 돌아와 한 번 읽으면 지운다.
 * 넣은 사진·메뉴 사진은 브라우저 안 주소·큰 글이라 탭 보관함에 넣지 않고 같은 탭 메모리에만 둔다
 * (로그인 화면을 오가도 페이지는 그대로라 남는다. 새로고침하면 사라짐 — 다시 넣으면 된다).
 */
const LOGIN_KEY = "promo:create-after-login";
let carried: { photos: string[]; docs: string[] } = { photos: [], docs: [] };

export function markLoginReturn(photos: string[], docs: string[]): void {
  carried = { photos: [...photos], docs: [...docs] };
  try {
    store()?.setItem(LOGIN_KEY, "1");
  } catch {
    // 막혀 있으면 1단계부터 (초안은 그대로)
  }
}

/** 로그인하고 돌아왔는지 + 들고 온 사진. 지우지는 않는다 (화면이 다 뜬 뒤 clearLoginReturn) */
export function peekLoginReturn(): { photos: string[]; docs: string[] } | null {
  try {
    return store()?.getItem(LOGIN_KEY) === "1" ? carried : null;
  } catch {
    return null;
  }
}

export function clearLoginReturn(): void {
  carried = { photos: [], docs: [] };
  try {
    store()?.removeItem(LOGIN_KEY);
  } catch {
    // 탭을 닫으면 사라진다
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
