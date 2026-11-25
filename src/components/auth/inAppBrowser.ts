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
