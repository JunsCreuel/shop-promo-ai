import { EMPTY_BRIEF, type Brief } from "./brief";
import { EMPTY_SHOP, PURPOSES, type Purpose, type ShopInput } from "./options";

/**
 * 주문서 초안 보관. 서버로는 보내지 않는다. 사진(브라우저 안 주소, 큼)은 넣지 않는다.
 * - 탭 초안 (2026-11-25 컨설팅 P0-2): 메뉴판·쿠폰 같은 다른 화면에 갔다가 뒤로 오면 빈 주문서였다 → 탭 보관함(sessionStorage), 탭을 닫으면 사라짐.
 * - 이어서 만들기 (P-013 ②, 2026-11-26): 탭을 닫아도 2단계까지 온 주문서를 이 기기 보관함(localStorage)에 계정별로 7일.
 *   전화·주소는 기기에 오래 두지 않는다 (돌아오면 마이페이지 가게 정보로 다시 채움). 주문하면·로그아웃하면·7일 지나면 지운다.
 * size · purpose = 상황을 고를 때 골라 둔 상품·목적 (예전엔 빠져서 돌아오면 포스터·기본 목적으로 돌아갔음)
 */
export type FormDraft = {
  v: 1;
  shop: ShopInput;
  brief: Brief;
  mode: "shop" | "personal";
  size?: string;
  purpose?: Purpose;
};
export type DraftInput = Omit<FormDraft, "v">;

const KEY = "promo:create-draft";
const ORDER_KEY = "promo:order-draft";
/** 이어서 만들기 보관 기간 (3단계 이어서 하기 쿠폰 기한과 같게) */
export const ORDER_DRAFT_MS = 7 * 24 * 60 * 60 * 1000;

function tab(): Storage | null {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null;
  }
}

function device(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

const OFFER_KEY = "promo:first-offer";
/** 먼저 제안에 답한 지 7일이 안 됐나 (agent/firstOffer.ts) */
export function offerHidden(now = Date.now()): boolean {
  try {
    return now - Number(device()?.getItem(OFFER_KEY) ?? 0) < ORDER_DRAFT_MS;
  } catch {
    return false;
  }
}
export function hideOffer(now = Date.now()): void {
  try {
    device()?.setItem(OFFER_KEY, String(now));
  } catch {
    // 보관함이 막혀 있으면 이번 화면에서만 닫힌다
  }
}

function pack(d: DraftInput): FormDraft {
  return {
    v: 1,
    shop: { ...d.shop, photo: null },
    brief: d.brief,
    mode: d.mode,
    size: d.size,
    purpose: d.purpose,
  };
}

/** 저장된 글을 초안으로 (모양이 다르면 null). 빠진 칸은 빈 값으로 채운다 */
function parse(raw: string | null | undefined): FormDraft | null {
  if (!raw) return null;
  const d = JSON.parse(raw) as Partial<FormDraft>;
  if (d.v !== 1 || !d.shop || !d.brief) return null;
  return {
    v: 1,
    shop: { ...EMPTY_SHOP, ...d.shop, photo: null },
    brief: { ...EMPTY_BRIEF, ...d.brief },
    mode: d.mode === "personal" ? "personal" : "shop",
    size: typeof d.size === "string" && d.size ? d.size.slice(0, 20) : undefined,
    purpose: PURPOSES.some((x) => x.id === d.purpose) ? d.purpose : undefined,
  };
}

export function saveFormDraft(d: DraftInput): void {
  try {
    tab()?.setItem(KEY, JSON.stringify(pack(d)));
  } catch {
    // 보관함이 꽉 찼거나 막혀 있으면 저장 없이
  }
}

/** 탭 초안 (없거나 모양이 다르면 null) */
export function readFormDraft(): FormDraft | null {
  try {
    return parse(tab()?.getItem(KEY));
  } catch {
    return null;
  }
}

type SavedOrder = FormDraft & { owner: string; until: number };

/** 이어서 만들기: 2단계까지 온 주문서를 계정별로 7일 (전화·주소는 빼고) */
export function saveOrderDraft(owner: string, d: DraftInput, now = Date.now()): void {
  if (!owner) return;
  const base = pack(d);
  const saved: SavedOrder = {
    ...base,
    shop: { ...base.shop, phone: "" },
    brief: { ...base.brief, address: "" },
    owner,
    until: now + ORDER_DRAFT_MS,
  };
  try {
    device()?.setItem(ORDER_KEY, JSON.stringify(saved));
  } catch {
    // 막혀 있으면 이어서 만들기 없이 (탭 초안은 그대로)
  }
}

/**
 * 이 계정의 이어서 만들기 초안 (없으면 null). 기한이 지났거나 다른 계정 것이면 그 자리에서 지운다
 * (2026-11-26 팀장: 공용 PC 에서 다른 계정으로 로그인하면 이전 계정 초안이 남지 않게). 로그인 전(owner 없음)은 읽지도 지우지도 않는다
 */
export function readOrderDraft(owner: string, now = Date.now()): FormDraft | null {
  if (!owner) return null;
  try {
    const raw = device()?.getItem(ORDER_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw) as Partial<SavedOrder>;
    if (typeof o.until !== "number" || o.until <= now || o.owner !== owner) {
      clearOrderDraft();
      return null;
    }
    return parse(raw);
  } catch {
    return null;
  }
}

/** 메뉴·내 디자인의 "이어서 만들기" 한 줄: 초안이 있으면 가게 이름(없으면 ""), 없으면 null */
export function orderDraftName(owner: string, now = Date.now()): string | null {
  const d = readOrderDraft(owner, now);
  return d ? d.shop.name.trim().slice(0, 40) : null;
}

export function clearOrderDraft(): void {
  try {
    device()?.removeItem(ORDER_KEY);
  } catch {
    // 막혀 있으면 7일 뒤 읽을 때 지운다
  }
}

/**
 * 로그인 전 "만들기" → 로그인 → /create 로 돌아오기 (P-013 ①, 2026-11-26 대표 승인 P-012 ③).
 * 초안은 위 탭 보관함에 그대로 남고, 돌아오면 2단계("만들기" 버튼이 있는 화면)부터 연다. 표시는 탭 보관함에 두고 돌아와 한 번 읽으면 지운다.
 * 넣은 사진·메뉴 사진은 브라우저 안 주소·큰 글이라 탭 보관함에 넣지 않고 같은 탭 메모리에만 둔다
 * (로그인 화면을 오가도 페이지는 그대로라 남는다. 새로고침하면 사라짐 — 다시 넣으면 된다).
 */
const LOGIN_KEY = "promo:create-after-login";
let carried: { photos: string[]; docs: string[]; logos: string[] } = {
  photos: [],
  docs: [],
  logos: [],
};

export function markLoginReturn(photos: string[], docs: string[], logos: string[] = []): void {
  carried = { photos: [...photos], docs: [...docs], logos: [...logos] };
  try {
    tab()?.setItem(LOGIN_KEY, "1");
  } catch {
    // 막혀 있으면 1단계부터 (초안은 그대로)
  }
}

/** 로그인하고 돌아왔는지 + 들고 온 사진. 지우지는 않는다 (화면이 다 뜬 뒤 clearLoginReturn) */
export function peekLoginReturn(): { photos: string[]; docs: string[]; logos: string[] } | null {
  try {
    return tab()?.getItem(LOGIN_KEY) === "1" ? carried : null;
  } catch {
    return null;
  }
}

export function clearLoginReturn(): void {
  carried = { photos: [], docs: [], logos: [] };
  try {
    tab()?.removeItem(LOGIN_KEY);
  } catch {
    // 탭을 닫으면 사라진다
  }
}
