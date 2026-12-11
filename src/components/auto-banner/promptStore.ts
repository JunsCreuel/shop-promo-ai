import { DEFAULT_OPTIONS, type AutoOptions } from "./options";

/**
 * 첫 화면 입력창 → 자동 제작 화면(/create)으로 넘기는 임시 보관함.
 * 같은 탭 안에서 페이지만 바뀌면 메모리에 두면 된다 (사진은 브라우저 안 주소라 서버로 나가지 않음).
 *
 * 첫 화면 입력창의 글(2026-11-17, 히어로 입력창 하나)은 로그인·가입 후 질문을 거치는 동안 페이지가 새로 열리므로
 * 탭 보관함(sessionStorage)에도 둔다. 탭을 닫으면 사라지고 서버로는 나가지 않는다. 주문서가 한 번 읽으면 지운다.
 */
/** touched: 첫 화면 조건 설정에서 원장님이 직접 고른 항목 (AI 가 덮어쓰지 않게) */
export type PromptHandoff = {
  text: string;
  photos: string[];
  opt: AutoOptions;
  touched: (keyof AutoOptions)[];
  go: boolean;
};

const KEY = "promo:hero-text";
/** 주문서 "알릴 내용" 칸 한도와 같게 (brief.ts CONTENT_MAX) */
export const HERO_TEXT_MAX = 800;

let pending: PromptHandoff | null = null;

/** 탭 보관함 (막혀 있거나 서버에서 부르면 null) */
function tabStore(): Storage | null {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null;
  }
}

export function setPrompt(p: PromptHandoff) {
  pending = p;
}

/** 첫 화면 입력창의 글을 맡긴다. 빈 글이면 예전에 맡긴 것을 지운다 */
export function setHeroText(text: string) {
  const t = text.trim().slice(0, HERO_TEXT_MAX);
  try {
    if (t) tabStore()?.setItem(KEY, t);
    else tabStore()?.removeItem(KEY);
  } catch {
    // 보관함이 꽉 찼거나 막혀 있으면 글 없이 주문서로 간다
  }
}

export function peekPrompt(): PromptHandoff | null {
  if (pending) return pending;
  let text = "";
  try {
    text = (tabStore()?.getItem(KEY) ?? "").trim().slice(0, HERO_TEXT_MAX);
  } catch {
    text = "";
  }
  // 글만 넘긴다: 바로 만들지 않고(go false) 주문서의 "알릴 내용"에 채운다
  return text ? { text, photos: [], opt: DEFAULT_OPTIONS, touched: [], go: false } : null;
}

export function clearPrompt() {
  pending = null;
  try {
    tabStore()?.removeItem(KEY);
  } catch {
    // 지우지 못해도 탭을 닫으면 사라진다
  }
}
