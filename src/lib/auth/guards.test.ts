import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import type { SessionUser, Shop } from "@/lib/types";

/**
 * 서버 전용 함수를 테스트하는 예시.
 * Firestore·쿠키를 쓰는 모듈은 vi.mock 으로 가짜로 바꾼다 (에뮬레이터 없이 돌아감).
 */
vi.mock("@/lib/db/shops", () => ({
  getShop: vi.fn(),
  getShopByOwnerUid: vi.fn(),
}));
vi.mock("./session", () => ({
  getSessionUser: vi.fn(),
}));

const shops = await import("@/lib/db/shops");
const session = await import("./session");
const { assertCanAccessShop, assertCanEditShop, requireApiUser } = await import("./guards");

const owner: SessionUser = { uid: "u1", role: "owner", name: "", email: "", phone: "", createdAt: "" };
const otherOwner: SessionUser = { ...owner, uid: "u2" };
const manager: SessionUser = { ...owner, uid: "m1", role: "manager" };
const shop = { id: "s1", ownerUid: "u1", plan: "lite" } as Shop;
const premiumShop = { id: "s2", ownerUid: "u1", plan: "premium" } as Shop;

beforeEach(() => {
  vi.mocked(shops.getShop).mockReset();
  vi.mocked(session.getSessionUser).mockReset();
});

describe("assertCanAccessShop", () => {
  it("가게 주인과 매니저는 가게를 돌려받는다", async () => {
    vi.mocked(shops.getShop).mockResolvedValue(shop);
    await expect(assertCanAccessShop(owner, "s1")).resolves.toBe(shop);
    await expect(assertCanAccessShop(manager, "s1")).resolves.toBe(shop);
  });

  it("다른 원장님이면 403", async () => {
    vi.mocked(shops.getShop).mockResolvedValue(shop);
    await expect(assertCanAccessShop(otherOwner, "s1")).rejects.toMatchObject({ status: 403 });
  });

  it("가게가 없으면 404", async () => {
    vi.mocked(shops.getShop).mockResolvedValue(null);
    await expect(assertCanAccessShop(owner, "nope")).rejects.toBeInstanceOf(HttpError);
    await expect(assertCanAccessShop(owner, "nope")).rejects.toMatchObject({ status: 404 });
  });
});

describe("assertCanEditShop", () => {
  it("원장님은 자기 가게를 고칠 수 있다 (요금제 상관없음)", async () => {
    vi.mocked(shops.getShop).mockResolvedValue(shop);
    await expect(assertCanEditShop(owner, "s1")).resolves.toBe(shop);
  });
  it("매니저는 프리미엄 가게만 고칠 수 있다", async () => {
    vi.mocked(shops.getShop).mockResolvedValue(premiumShop);
    await expect(assertCanEditShop(manager, "s2")).resolves.toBe(premiumShop);
    vi.mocked(shops.getShop).mockResolvedValue(shop);
    await expect(assertCanEditShop(manager, "s1")).rejects.toMatchObject({ status: 403, code: "plan_not_allowed" });
  });
  it("다른 원장님이면 403 forbidden", async () => {
    vi.mocked(shops.getShop).mockResolvedValue(shop);
    await expect(assertCanEditShop(otherOwner, "s1")).rejects.toMatchObject({ status: 403, code: "forbidden" });
  });
});

describe("requireApiUser", () => {
  it("로그인 안 했으면 401", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(null);
    await expect(requireApiUser()).rejects.toMatchObject({ status: 401 });
  });
  it("역할이 다르면 403", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(owner);
    await expect(requireApiUser("manager")).rejects.toMatchObject({ status: 403 });
  });
  it("맞으면 사용자를 돌려준다", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(manager);
    await expect(requireApiUser("manager")).resolves.toBe(manager);
  });
});
