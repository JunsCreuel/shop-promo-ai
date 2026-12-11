import { describe, expect, it } from "vitest";
import { needsLogin } from "./protectedPaths";

describe("needsLogin (proxy 1차 확인)", () => {
  it("/create 딱 그 주소는 로그인 없이 연다 (P-013 ①)", () => {
    expect(needsLogin("/create")).toBe(false);
  });

  it("/create 하위 화면은 그대로 로그인 필요", () => {
    for (const p of [
      "/create/",
      "/create/menu",
      "/create/coupon",
      "/create/welcome",
      "/create/cards",
    ])
      expect(needsLogin(p), p).toBe(true);
  });

  it("내 디자인·편집기·관리자·대시보드는 그대로 로그인 필요", () => {
    for (const p of ["/designs", "/designs/abc", "/admin", "/admin/stats", "/dashboard"])
      expect(needsLogin(p), p).toBe(true);
  });

  it("공개 화면과 이름만 비슷한 주소는 막지 않는다", () => {
    for (const p of ["/", "/pricing", "/login", "/help", "/created", "/create-x"])
      expect(needsLogin(p), p).toBe(false);
  });
});
