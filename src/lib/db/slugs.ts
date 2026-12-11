/**
 * 가게 주소(/s/{slug}) 규칙. 순수 함수만 있어서 화면·서버 어디서든 쓸 수 있다.
 * 저장(중복 막기)은 shops.ts 의 setShopSlug() 가 slugs 컬렉션과 트랜잭션으로 한다.
 *
 * 규칙: 영어 소문자·숫자·하이픈(-), 3~40자, 하이픈으로 시작하거나 끝나지 않음.
 * (한글 주소는 카톡 공유 때 %EA%B0... 처럼 길게 깨져 보여서 첫 버전은 영문만)
 */

export const SLUG_MIN_LENGTH = 3;
export const SLUG_MAX_LENGTH = 40;
const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

/** 서비스 경로와 겹치거나 헷갈리는 주소 */
export const RESERVED_SLUGS = [
  "admin",
  "api",
  "app",
  "login",
  "logout",
  "signup",
  "dashboard",
  "billing",
  "settings",
  "help",
  "about",
  "terms",
  "privacy",
  "new",
  "edit",
  "s",
  "www",
] as const;

/** 입력값을 주소 모양으로 다듬는다. 예: " Yeppeo Skin_Care! " → "yeppeo-skin-care" */
export function normalizeSlug(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/g, "");
}

export type SlugCheck = { ok: true } | { ok: false; message: string };

/** 주소 규칙 검사 (중복 검사는 아님). message 는 원장님께 보여 줄 문장. */
export function validateSlug(slug: string): SlugCheck {
  if (slug.length < SLUG_MIN_LENGTH)
    return { ok: false, message: `주소는 ${SLUG_MIN_LENGTH}자 이상이어야 해요.` };
  if (slug.length > SLUG_MAX_LENGTH)
    return { ok: false, message: `주소는 ${SLUG_MAX_LENGTH}자 이하로 해 주세요.` };
  if (!SLUG_PATTERN.test(slug)) {
    return {
      ok: false,
      message: "영어 소문자, 숫자, 하이픈(-)만 쓸 수 있어요. 하이픈으로 시작하거나 끝날 수 없어요.",
    };
  }
  if ((RESERVED_SLUGS as readonly string[]).includes(slug)) {
    return { ok: false, message: "이 주소는 쓸 수 없어요. 다른 주소를 골라 주세요." };
  }
  return { ok: true };
}
