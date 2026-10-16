import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import { shopSchema, type SessionUser, type Shop } from "@/lib/types";

/**
 * PATCH /api/shop/section 단위 테스트 (Firestore·로그인은 가짜로 바꾼다).
 * 실제 에뮬레이터에서의 확인은 tests/e2e/shop.spec.ts.
 */
vi.mock("@/lib/auth/guards", () => ({
  requireApiUser: vi.fn(),
  assertCanEditShop: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ updateShop: vi.fn() }));
vi.mock("@/lib/revalidate", () => ({ revalidateShopPages: vi.fn() }));

const guards = await import("@/lib/auth/guards");
const repo = await import("@/lib/db");
const { PATCH } = await import("./route");

const owner: SessionUser = { uid: "u1", role: "owner", name: "", email: "", phone: "", createdAt: "" };
const shop: Shop = shopSchema.parse({
  id: "s1",
  ownerUid: "u1",
  name: "가게",
  managerMemo: "매니저만 보는 메모",
  createdAt: "2026-10-01T00:00:00.000Z",
  updatedAt: "2026-10-01T00:00:00.000Z",
});

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost:3000/api/shop/section", {
    method: "PATCH",
    headers: { "content-type": "application/json", origin: "http://localhost:3000", host: "localhost:3000", ...headers },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.mocked(guards.requireApiUser).mockReset().mockResolvedValue(owner);
  vi.mocked(guards.assertCanEditShop).mockReset().mockResolvedValue(shop);
  vi.mocked(repo.updateShop)
    .mockReset()
    .mockImplementation(async (_id, patch) => shopSchema.parse({ ...shop, ...patch }));
});

describe("PATCH /api/shop/section", () => {
  it("로그인한 사람과 요청의 가게 id 로 권한을 확인한 뒤, 그 구역 필드만 저장한다", async () => {
    const res = await PATCH(request({ shopId: "s1", section: "memo", data: { ownerMemo: "메모", plan: "premium", ownerUid: "x" } }));
    expect(res.status).toBe(200);
    expect(guards.assertCanEditShop).toHaveBeenCalledWith(owner, "s1");
    expect(repo.updateShop).toHaveBeenCalledWith("s1", { ownerMemo: "메모" });
    const body = await res.json();
    expect(JSON.stringify(body)).not.toContain("매니저만 보는 메모");
    expect(body.shop.plan).toBe("lite");
  });

  it("권한이 없으면 저장하지 않고 403", async () => {
    vi.mocked(guards.assertCanEditShop).mockRejectedValue(new HttpError(403, "forbidden", "이 가게를 다룰 권한이 없어요."));
    const res = await PATCH(request({ shopId: "other", section: "memo", data: { ownerMemo: "x" } }));
    expect(res.status).toBe(403);
    expect(repo.updateShop).not.toHaveBeenCalled();
  });

  it("다른 사이트에서 온 요청은 권한 확인 전에 거절", async () => {
    const res = await PATCH(request({ shopId: "s1", section: "memo", data: { ownerMemo: "x" } }, { origin: "https://evil.example" }));
    expect(res.status).toBe(403);
    expect(guards.assertCanEditShop).not.toHaveBeenCalled();
    expect(repo.updateShop).not.toHaveBeenCalled();
  });

  it("입력이 틀리면 칸별 오류와 함께 400", async () => {
    const res = await PATCH(request({ shopId: "s1", section: "basic", data: { name: "" } }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.fieldErrors.name).toBe("가게 이름을 적어 주세요.");
    expect(repo.updateShop).not.toHaveBeenCalled();
  });

  it("모르는 구역은 400", async () => {
    const res = await PATCH(request({ shopId: "s1", section: "plan", data: { plan: "premium" } }));
    expect(res.status).toBe(400);
    expect(repo.updateShop).not.toHaveBeenCalled();
  });
});
