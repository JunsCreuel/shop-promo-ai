"use client";

import { useEffect } from "react";
import { kakaoHandoffUrl } from "./inAppBrowser";

const TRIED = "promo:kakao-out";

/**
 * 카카오톡 안 브라우저로 열리면 첫 화면에서 한 번 바깥 브라우저로 넘긴다 (P-015, 2026-11-28 대표 "카톡을 거쳐도 다른 사이트처럼 돼야 정상").
 * 어느 화면으로 들어와도 같게 맨 바깥 틀(app/layout.tsx)에 둔다. 아무것도 그리지 않는다.
 * 넘긴 표시는 그 카톡 창의 탭 보관함에 — 카톡으로 돌아와 그 창에서 다시 움직여도 또 넘기지 않는다(고리 없음).
 * 넘기지 못하는 예전 카톡이면 화면은 그대로이고, 로그인 화면의 "다른 브라우저로 열기"가 받친다.
 */
export function KakaoOut() {
  useEffect(() => {
    let tried = false;
    try {
      tried = sessionStorage.getItem(TRIED) === "1";
    } catch {
      // 보관함이 막혀 있으면 새로 열 때마다 한 번 (앱 주소로 넘기는 것이라 같은 화면이 되풀이해 열리지는 않음)
    }
    const url = kakaoHandoffUrl(navigator.userAgent, window.location.href, tried);
    if (!url) return;
    try {
      sessionStorage.setItem(TRIED, "1");
    } catch {
      // 위와 같음
    }
    window.location.href = url;
  }, []);
  return null;
}
