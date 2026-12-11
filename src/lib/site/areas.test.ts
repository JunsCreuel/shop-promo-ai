import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { areaOf, mayOpen } from "./areas";

/** src/app 의 화면 주소 전부 ((묶음) 폴더는 주소에서 뺌) */
function pages(dir = join(process.cwd(), "src/app"), base = ""): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (!statSync(full).isDirectory()) {
      if (name === "page.tsx") out.push(base || "/");
      continue;
    }
    if (name === "api" || name.startsWith("_")) continue;
    const seg = name.startsWith("(") ? "" : `/${name.replace(/^\[(.+)\]$/, "x")}`;
    out.push(...pages(full, `${base}${seg}`));
  }
  return out;
}

describe("사이트 화면 나누기", () => {
  it("바깥 손님: 소개 · 상담 · 약관 · 로그인은 누구나", () => {
    for (const p of [
      "/",
      "/pricing",
      "/help",
      "/help/x",
      "/privacy",
      "/terms",
      "/login",
      "/signup",
      "/s/x",
      "/create",
    ])
      expect(areaOf(p), p).toBe("public");
  });
  it("무료 체험: 만들기 첫 화면 · 결과 · 마이페이지는 로그인한 손님", () => {
    for (const p of ["/create/welcome", "/designs", "/designs/x", "/designs/x/edit", "/me"])
      expect(areaOf(p), p).toBe("trial");
  });
  it("나머지 만들기 · 가게 관리 · 웹 사장님 앱은 관리자만", () => {
    for (const p of [
      "/create/cards",
      "/create/blog",
      "/create/menu",
      "/create/coupon",
      "/admin",
      "/admin/clients/x",
      "/dashboard/shop",
      "/app",
      "/designs/edit",
    ])
      expect(areaOf(p), p).toBe("staff");
  });
  it("사이트의 모든 화면이 어느 한 쪽에 들어간다 (새 화면은 기본 public 이라 여기서 확인)", () => {
    const known = new Set([
      "/",
      "/pricing",
      "/brand",
      "/help",
      "/help/x",
      "/privacy",
      "/terms",
      "/login",
      "/signup",
      "/s/x",
      "/create",
    ]);
    const loose = pages().filter((p) => areaOf(p) === "public" && !known.has(p));
    expect(loose, "새 화면이 public 으로 열림 — areas.ts 에 넣을지 정하기").toEqual([]);
  });
  it("누가 열 수 있나", () => {
    expect(mayOpen("public")).toBe(true);
    expect(mayOpen("trial")).toBe(false);
    expect(mayOpen("trial", "owner")).toBe(true);
    expect(mayOpen("staff", "owner")).toBe(false);
    expect(mayOpen("staff", "manager")).toBe(true);
  });
});
