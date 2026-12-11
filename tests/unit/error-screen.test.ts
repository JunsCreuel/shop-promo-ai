import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import ErrorPage from "@/app/error";
import GlobalError from "@/app/global-error";

/**
 * 오류 화면 (2026-11-19 보안 점검 3번): 화면이 터지면 Next.js 기본 화면(영어 "This page couldn't load")만 나오던 것.
 * - 우리 말로 제목 + "다시 시도" + "처음으로"
 * - 서버 기록과 맞춰 볼 오류 번호(digest)만 보여 주고, 오류 내용·경로·스택은 손님 화면에 내지 않는다
 * - 맨 바깥(global-error)은 화면 틀이 통째로 없을 때라 html·body 를 직접 갖는다
 */
const secret = Object.assign(
  new Error("FIRESTORE key=abc123 at /workspace/src/lib/credits/credits.ts:42"),
  { digest: "2338659472" },
);
const retry = () => {};

const pages = [
  [
    "error.tsx",
    (error: unknown) =>
      renderToStaticMarkup(createElement(ErrorPage, { error, retry, reset: retry })),
  ],
  [
    "global-error.tsx",
    (error: unknown) =>
      renderToStaticMarkup(createElement(GlobalError, { error, retry, reset: retry })),
  ],
] as const;

describe.each(pages)("오류 화면 %s", (_name, html) => {
  it("우리 말 제목과 다시 시도 · 처음으로가 있다", () => {
    const out = html(secret);
    expect(out).toContain("화면을 불러오지 못했어요");
    expect(out).toMatch(/<button[^>]*>[^<]*다시 시도/);
    expect(out).toMatch(/<a[^>]*href="\/"[^>]*>[^<]*처음으로/);
    expect(out).not.toMatch(/This page couldn.t load|Application error/i);
  });

  it("PROMO 로고가 있고, 누르면 첫 화면으로 간다", () => {
    expect(html(secret)).toMatch(
      /<a[^>]*href="\/\?home=1"[^>]*>(?:(?!<\/a>).)*aria-label="PROMO"|<a[^>]*href="\/\?home=1"[^>]*aria-label="PROMO"/,
    );
  });

  it("서버 기록과 맞춰 볼 오류 번호만 보여 주고, 오류 내용·경로·스택은 내지 않는다", () => {
    const out = html(secret);
    expect(out).toContain("오류 번호 2338659472");
    expect(out).not.toContain("FIRESTORE");
    expect(out).not.toContain("abc123");
    expect(out).not.toContain("/workspace");
    expect(out).not.toContain("credits.ts");
  });

  it("오류 번호가 없거나 던진 값이 Error 가 아니어도 그린다 (던진 글은 내지 않음)", () => {
    const out = html("결제 키 sk_live_zzz 가 틀림");
    expect(out).toContain("화면을 불러오지 못했어요");
    expect(out).not.toContain("오류 번호");
    expect(out).not.toContain("sk_live_zzz");
    expect(html(null)).toContain("다시 시도");
  });
});

describe("맨 바깥 오류 화면", () => {
  it("화면 틀이 없으므로 html(한국어)·body·제목을 직접 갖는다", () => {
    const out = renderToStaticMarkup(
      createElement(GlobalError, { error: secret, retry, reset: retry }),
    );
    expect(out).toMatch(/^<html lang="ko"/);
    expect(out).toContain("<body");
    expect(out).toContain("<title>오류 | PROMO</title>");
  });
});
