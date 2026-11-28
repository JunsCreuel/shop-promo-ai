/**
 * 앱 안 브라우저 알아보기 (2026-11-25 P-010, 근거 docs/agents/round1/P-007-mobile-app.md):
 * 구글은 앱 안 내장 브라우저(웹뷰)의 로그인을 막는다 → 카톡으로 받은 링크를 연 사장님이 로그인에서 막힌다.
 * 그런 브라우저면 로그인 버튼 자리에 "다른 브라우저로 열기"를 보인다. 일반 브라우저는 그대로.
 */
export type InApp = "kakao" | "instagram" | "facebook" | "naver" | "line";
export type Os = "android" | "ios" | "other";

/** 앱 안 브라우저면 그 앱, 아니면 null (사용자 에이전트 문자열로) */
export function inAppOf(ua: string): InApp | null {
  if (/KAKAOTALK/i.test(ua)) return "kakao";
  if (/Instagram/i.test(ua)) return "instagram";
  if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) return "facebook";
  if (/NAVER\(inapp|NAVER\/\d/i.test(ua)) return "naver";
  if (/\bLine\/\d/i.test(ua)) return "line";
  return null;
}

export function osOf(ua: string): Os {
  if (/Android/i.test(ua)) return "android";
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  return "other";
}

/**
 * 카카오톡 안 브라우저면 첫 화면에서 한 번 바깥 브라우저(아이폰 사파리 · 안드로이드 기본 브라우저)로 넘길 주소, 아니면 null (P-015, 2026-11-28).
 * 카톡 안에서 구글 로그인을 시작하면 시작 기록은 카톡 쪽에 남고 구글 화면은 사파리로 넘어가, 돌아온 Firebase 처리 화면이
 * "missing initial state"로 끊긴다. 로그인 버튼에서 넘기면 그동안 적은 주문서(탭·기기 보관함)가 카톡 쪽에 남아 잃는다 → 무엇을 적기 전에 넘긴다.
 * tried = 이 카톡 창에서 이미 한 번 넘겼음 → 다시 넘기지 않는다 (카톡으로 돌아와 다시 눌러도 고리 없이, 그때는 로그인 화면의 "다른 브라우저로 열기").
 * 인스타·네이버 등 다른 앱은 이번 범위 밖 (로그인 화면에서 그대로).
 */
export function kakaoHandoffUrl(ua: string, href: string, tried: boolean): string | null {
  if (tried || inAppOf(ua) !== "kakao") return null;
  return externalUrl("kakao", osOf(ua), href);
}

/**
 * 바깥 브라우저로 여는 주소. 없으면 null (그때는 주소 복사).
 * - 카카오톡: kakaotalk://web/openExternal?url=… (안드로이드·아이폰 모두)
 * - 라인: 주소에 openExternalBrowser=1
 * - 그 밖의 안드로이드 앱(인스타·페이스북·네이버): 크롬으로 여는 intent 주소
 * - 아이폰 인스타·페이스북·네이버: 바깥으로 여는 공식 방법이 없어 null
 */
export function externalUrl(app: InApp, os: Os, url: string): string | null {
  if (app === "kakao") return `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
  if (app === "line") {
    const u = new URL(url);
    u.searchParams.set("openExternalBrowser", "1");
    return u.toString();
  }
  if (os === "android") {
    const u = new URL(url);
    return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.replace(":", "")};package=com.android.chrome;end`;
  }
  return null;
}
