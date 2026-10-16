import { describe, expect, it } from "vitest";
import { canAccessShop, canEditShop, homePathFor, parseManagerEmails, roleForEmail, safeNextPath } from "./roles";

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
  it("목록에 있고 이메일 인증이 끝났으면 manager (대소문자 무시)", () => {
    expect(roleForEmail("MANAGER@example.com", managers, true)).toBe("manager");
  });
  it("목록에 있어도 이메일 인증 전이면 owner (먼저 가입해서 매니저 권한을 가져가는 것 방지)", () => {
    expect(roleForEmail("manager@example.com", managers, false)).toBe("owner");
  });
  it("없으면 owner", () => {
    expect(roleForEmail("owner@example.com", managers, true)).toBe("owner");
    expect(roleForEmail(null, managers, true)).toBe("owner");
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

describe("canEditShop", () => {
  it("원장님은 자기 가게만 고칠 수 있다", () => {
    expect(canEditShop({ uid: "u1", role: "owner" }, { ownerUid: "u1", plan: "lite" })).toBe(true);
    expect(canEditShop({ uid: "u2", role: "owner" }, { ownerUid: "u1", plan: "premium" })).toBe(false);
  });
  it("매니저는 프리미엄 가게만 대신 고칠 수 있다", () => {
    const m = { uid: "m1", role: "manager" as const };
    expect(canEditShop(m, { ownerUid: "u1", plan: "premium" })).toBe(true);
    expect(canEditShop(m, { ownerUid: "u1", plan: "standard" })).toBe(false);
    expect(canEditShop(m, { ownerUid: "u1", plan: "lite" })).toBe(false);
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

  it("검색어·위치(#)는 그대로 둔다", () => {
    expect(safeNextPath("/dashboard/content?tab=place#news")).toBe("/dashboard/content?tab=place#news");
  });

  it("탭·줄바꿈·역슬래시로 다른 사이트로 새는 주소는 거절한다 (브라우저는 이 글자들을 지우거나 / 로 읽음)", () => {
    expect(safeNextPath("/\t/evil.com")).toBeNull();
    expect(safeNextPath("/\n/evil.com")).toBeNull();
    expect(safeNextPath("/\r/evil.com")).toBeNull();
    expect(safeNextPath("/\t\\evil.com")).toBeNull();
    expect(safeNextPath("/\\evil.com")).toBeNull();
    expect(safeNextPath("\\/evil.com")).toBeNull();
    expect(safeNextPath(" /dashboard")).toBeNull();
    expect(safeNextPath("/dash board")).toBeNull();
    expect(safeNextPath("/\u0000/evil.com")).toBeNull();
  });

  it("풀고 나면 // 로 시작하는 주소도 거절한다", () => {
    expect(safeNextPath("/.//evil.com")).toBeNull();
    expect(safeNextPath("/x/..//evil.com")).toBeNull();
    expect(safeNextPath("///evil.com")).toBeNull();
  });

  it("%09 처럼 인코딩된 글자는 우리 사이트 안의 경로로만 남는다", () => {
    const result = safeNextPath("/%09/evil.com");
    expect(result).toBe("/%09/evil.com");
    // 브라우저가 읽어도 우리 사이트 안이다
    expect(new URL(result!, "https://shop.example").origin).toBe("https://shop.example");
  });

  it("로그인·가입·API 경로는 풀어 본 경로로 막는다", () => {
    expect(safeNextPath("/signup?x=1")).toBeNull();
    expect(safeNextPath("/api/auth/session")).toBeNull();
    expect(safeNextPath("/dashboard/../login")).toBeNull();
    expect(safeNextPath("/./api/ai/landing")).toBeNull();
  });
});
