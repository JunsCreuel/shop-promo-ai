import { describe, expect, it } from "vitest";
import { externalUrl, inAppOf, kakaoHandoffUrl, osOf } from "./inAppBrowser";

/** P-010: 구글이 막는 앱 안 브라우저 알아보기 (대표 사용자 에이전트 문자열) */
const UA = {
  kakaoAndroid:
    "Mozilla/5.0 (Linux; Android 14; SM-S918N Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36;KAKAOTALK 2410460",
  kakaoIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.9.5",
  instaIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 345.0.0.32.97 (iPhone15,2; iOS 17_5; ko_KR; ko; scale=3.00; 1179x2556; 634108168)",
  instaAndroid:
    "Mozilla/5.0 (Linux; Android 13; SM-G991N Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.6723.107 Mobile Safari/537.36 Instagram 352.0.0.38.100 Android (33/13; 480dpi; 1080x2176; samsung; SM-G991N; o1s; exynos2100; ko_KR; 650373617)",
  facebookIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/470.0.0.43.109;FBBV/615040406;FBDV/iPhone14,5;FBMD/iPhone;FBSN/iOS;FBSV/17.4;FBSS/3;FBLC/ko_KR]",
  naverAndroid:
    "Mozilla/5.0 (Linux; Android 14; SM-S911N Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36 NAVER(inapp; search; 2000; 12.10.1)",
  lineIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.10.0",
  chromeAndroid:
    "Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  safariIos:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1",
  samsungInternet:
    "Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
  naverWhale:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Whale/4.29.282.14 Safari/537.36",
  desktopChrome:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

describe("앱 안 브라우저 알아보기", () => {
  it("카톡·인스타·페이스북·네이버·라인 앱 안", () => {
    expect(inAppOf(UA.kakaoAndroid)).toBe("kakao");
    expect(inAppOf(UA.kakaoIos)).toBe("kakao");
    expect(inAppOf(UA.instaIos)).toBe("instagram");
    expect(inAppOf(UA.instaAndroid)).toBe("instagram");
    expect(inAppOf(UA.facebookIos)).toBe("facebook");
    expect(inAppOf(UA.naverAndroid)).toBe("naver");
    expect(inAppOf(UA.lineIos)).toBe("line");
  });
  it("일반 브라우저는 그대로 (크롬·사파리·삼성 인터넷·웨일·PC)", () => {
    for (const ua of [
      UA.chromeAndroid,
      UA.safariIos,
      UA.samsungInternet,
      UA.naverWhale,
      UA.desktopChrome,
    ])
      expect(inAppOf(ua)).toBeNull();
  });
  it("바깥 브라우저로 여는 주소", () => {
    const url = "https://example.test/login?next=%2Fcreate";
    expect(externalUrl("kakao", osOf(UA.kakaoIos), url)).toBe(
      `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`,
    );
    expect(externalUrl("instagram", osOf(UA.instaAndroid), url)).toBe(
      "intent://example.test/login?next=%2Fcreate#Intent;scheme=https;package=com.android.chrome;end",
    );
    expect(externalUrl("line", "ios", url)).toContain("openExternalBrowser=1");
    // 아이폰 인스타·페이스북은 공식 방법이 없어 주소 복사
    expect(externalUrl("instagram", osOf(UA.instaIos), url)).toBeNull();
    expect(externalUrl("facebook", osOf(UA.facebookIos), url)).toBeNull();
  });

  // P-015 (2026-11-28 대표 "카톡을 거쳐도 다른 사이트처럼 돼야 정상"): 카톡 안이면 첫 화면에서 한 번 바깥 브라우저로
  it("카카오톡 안이면 첫 화면에서 한 번 바깥 브라우저로 넘긴다 (아이폰·안드로이드)", () => {
    const url = "https://example.test/create?draft=1";
    const out = `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
    expect(kakaoHandoffUrl(UA.kakaoIos, url, false)).toBe(out);
    expect(kakaoHandoffUrl(UA.kakaoAndroid, url, false)).toBe(out);
  });
  it("이미 한 번 넘겼으면 다시 넘기지 않는다 (고리 없음)", () => {
    expect(kakaoHandoffUrl(UA.kakaoIos, "https://example.test/", true)).toBeNull();
  });
  it("바깥 브라우저(사파리·크롬)와 다른 앱 안 브라우저는 그대로", () => {
    for (const ua of [
      UA.safariIos,
      UA.chromeAndroid,
      UA.samsungInternet,
      UA.desktopChrome,
      UA.instaIos,
      UA.instaAndroid,
      UA.naverAndroid,
      UA.facebookIos,
      UA.lineIos,
    ]) {
      expect(kakaoHandoffUrl(ua, "https://example.test/", false)).toBeNull();
    }
  });
});
