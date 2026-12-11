"use client";

import { ERROR_TITLE, errorNumberOf, type ErrorScreenProps } from "@/components/layout/ErrorScreen";
import { HOME_HREF } from "@/config/site";

/**
 * 맨 바깥 오류 화면 (2026-11-19 보안 점검 3번): 화면 틀(layout.tsx) 자체가 터졌을 때 그것을 통째로 대신한다.
 * 이때는 우리 스타일·글꼴이 없으므로 html·body 와 모양을 직접 갖는다 (색은 DESIGN.md 토큰 값 그대로).
 * "처음으로"는 페이지를 새로 여는 일반 링크 — 틀이 터진 상태라 화면 안 이동보다 새로 여는 편이 낫다.
 */
const C = {
  ink: "#222222",
  muted: "#6a6a6a",
  line: "#dddddd",
  brand: "#c4501a",
  brandSoft: "#fff6f0",
  brandDot: "#f37021",
};
const FONT =
  '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const BUTTON = {
  boxSizing: "border-box",
  height: 44,
  padding: "0 16px",
  borderRadius: 12,
  fontSize: 15,
  fontWeight: 600,
  fontFamily: FONT,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  textDecoration: "none",
} as const;

export default function GlobalError({ error, retry }: ErrorScreenProps) {
  const no = errorNumberOf(error);
  return (
    <html lang="ko">
      <head>
        <title>오류 | PROMO</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#ffffff",
          color: C.ink,
          fontFamily: FONT,
          padding: "0 16px",
        }}
      >
        <main style={{ textAlign: "center", maxWidth: 420 }}>
          <a
            href={HOME_HREF}
            aria-label="PROMO"
            style={{
              display: "inline-block",
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: "-0.02em",
              color: C.ink,
              textDecoration: "none",
            }}
          >
            PROMO<span style={{ color: C.brandDot }}>.</span>
          </a>
          <h1 style={{ margin: "28px 0 0", fontSize: 20, fontWeight: 700 }}>{ERROR_TITLE}</h1>
          {no && (
            <p
              style={{
                margin: "8px 0 0",
                fontSize: 14,
                color: C.muted,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              오류 번호 {no}
            </p>
          )}
          <div
            style={{
              marginTop: 24,
              display: "flex",
              gap: 8,
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              onClick={() => retry()}
              style={{ ...BUTTON, border: "none", background: C.brand, color: "#ffffff" }}
            >
              다시 시도
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- 화면 틀이 터진 상태라 페이지를 새로 연다 */}
            <a
              href="/"
              style={{
                ...BUTTON,
                border: `1px solid ${C.line}`,
                background: "#ffffff",
                color: C.ink,
              }}
            >
              처음으로
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
