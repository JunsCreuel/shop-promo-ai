import { describe, expect, it } from "vitest";
import { canAccessShop, homePathFor, parseManagerEmails, roleForEmail, safeNextPath } from "./roles";

describe("parseManagerEmails", () => {
  it("쉼표로 나누고 공백·대소문자를 정리한다", () => {
    expect(parseManagerEmails(" Manager@Example.com, b@x.com ,, ")).toEqual(["manager@example.com", "b@x.com"]);
  });
  it("빈 값이면 빈 배열", () => {
    expect(parseManagerEmails("")).toEqual([]);
  });
});

describe("roleForEmail", () => {
  const managers = ["manager@example.com"];
  it("목록에 있으면 manager (대소문자 무시)", () => {
    expect(roleForEmail("MANAGER@example.com", managers)).toBe("manager");
  });
  it("없으면 owner", () => {
    expect(roleForEmail("owner@example.com", managers)).toBe("owner");
    expect(roleForEmail(null, managers)).toBe("owner");
  });
});

describe("canAccessShop", () => {
  const shop = { ownerUid: "u1" };
  it("가게 주인은 접근 가능", () => {
    expect(canAccessShop({ uid: "u1", role: "owner" }, shop)).toBe(true);
  });
  it("다른 원장님은 접근 불가", () => {
    expect(canAccessShop({ uid: "u2", role: "owner" }, shop)).toBe(false);
  });
  it("매니저는 어느 가게든 접근 가능", () => {
    expect(canAccessShop({ uid: "m1", role: "manager" }, shop)).toBe(true);
  });
});

describe("homePathFor", () => {
  it("매니저는 /admin, 가게 없는 원장님은 가게 만들기로", () => {
    expect(homePathFor("manager", false)).toBe("/admin");
    expect(homePathFor("owner", false)).toBe("/dashboard/shop");
    expect(homePathFor("owner", true)).toBe("/dashboard");
  });
});

describe("safeNextPath", () => {
  it("우리 사이트 안 경로만 허용한다", () => {
    expect(safeNextPath("/dashboard/banners")).toBe("/dashboard/banners");
    expect(safeNextPath("https://evil.example")).toBeNull();
    expect(safeNextPath("//evil.example")).toBeNull();
    expect(safeNextPath("/login")).toBeNull();
    expect(safeNextPath(undefined)).toBeNull();
  });
});
