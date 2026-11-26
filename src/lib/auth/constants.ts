/**
 * 로그인 쿠키 이름 등 상수. proxy.ts 에서도 쓰므로 다른 것을 import 하지 않는다.
 */

/** 세션 쿠키 이름. Firebase Hosting/App Hosting 은 "__session" 쿠키만 서버로 넘겨 준다. */
export const SESSION_COOKIE_NAME = "__session";

/** 세션 유지 기간 (Firebase 세션 쿠키는 최대 14일) */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 5; // 5일

/** "로그인 상태 유지"를 고른 세션 (P-011 2026-11-25 대표 승인, Firebase 세션 쿠키 최대 14일) */
export const REMEMBER_MAX_AGE_SECONDS = 60 * 60 * 24 * 14; // 14일

/** 매니저가 "대신 수정하기"로 들어간 가게 id 를 담는 쿠키 */
export const ACTING_SHOP_COOKIE_NAME = "acting_shop";

/** 로그인 화면 경로 */
export const LOGIN_PATH = "/login";
