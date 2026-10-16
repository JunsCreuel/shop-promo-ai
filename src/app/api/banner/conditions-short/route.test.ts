import { beforeEach, describe, expect, it, vi } from "vitest";
import { activeSubscription, dbMock, jsonRequest, otherOwner, owner } from "@/lib/banner/testing/mocks";
import { makeShop } from "@/lib/banner/testing/fixtures";

vi.mock("@/lib/firebase/admin", () => ({ db: {}, auth: {}, bucket: {}, adminApp: {} }));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/db/shops", () => ({ getShop: vi.fn(), getShopByOwnerUid: vi.fn() }));
vi.mock("@/lib/db", () => dbMock());

const session = await import("@/lib/auth/session");
const shops = await import("@/lib/db/shops");
const db = await import("@/lib/db");
const { POST } = await import("./route");

const conditions = "1인 1회 한정, 예약 필수, 다른 이벤트와 중복 적용 불가, 현장 결제 시에만 적용";
const shop = makeShop({ events: [{ ...makeShop().events[0], conditions }, { ...makeShop().events[0], id: "e2" }] });
const post = (body: unknown) => POST(jsonRequest("/api/banner/conditions-short", body));

beforeEach(() => {
  vi.mocked(session.getSessionUser).mockReset().mockResolvedValue(owner);
  vi.mocked(shops.getShop).mockReset().mockResolvedValue(shop);
  vi.mocked(db.getSubscription).mockReset().mockResolvedValue(activeSubscription as never);
  vi.mocked(db.updateShop).mockReset().mockImplementation(async (_id, patch) => ({ ...shop, ...patch }) as never);
});

describe("POST /api/banner/conditions-short", () => {
  it("검사를 통과하면 그 이벤트의 conditionsShort 만 바꾼다", async () => {
    const res = await post({ shopId: "s1", eventId: "e1", versions: { square: "1인 1회 한정·예약 필수·중복 불가·현장 결제" } });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, conditionsShort: { square: "1인 1회 한정·예약 필수·중복 불가·현장 결제" } });
    const patch = vi.mocked(db.updateShop).mock.calls[0][1];
    expect(Object.keys(patch)).toEqual(["events"]);
    expect(patch.events?.[0]).toMatchObject({ id: "e1", conditions, conditionsShort: { square: "1인 1회 한정·예약 필수·중복 불가·현장 결제" } });
    expect(patch.events?.[1]).toEqual(shop.events[1]);
  });

  it("숫자를 바꾸면 400 (저장 안 함)", async () => {
    const res = await post({ shopId: "s1", eventId: "e1", versions: { square: "1인 2회 한정·예약 필수·중복 불가·현장 결제" } });
    expect(res.status).toBe(400);
    expect(db.updateShop).not.toHaveBeenCalled();
  });

  it("다른 원장님은 403", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(otherOwner);
    expect((await post({ shopId: "s1", eventId: "e1", versions: { square: "" } })).status).toBe(403);
  });

  it("없는 이벤트는 404, 이미 짧은 조건은 400", async () => {
    expect((await post({ shopId: "s1", eventId: "zz", versions: { square: "" } })).status).toBe(404);
    expect((await post({ shopId: "s1", eventId: "e2", versions: { square: "1인 1회" } })).status).toBe(400);
  });

  it("빈 글이면 그 크기의 줄인 조건을 지운다", async () => {
    vi.mocked(shops.getShop).mockResolvedValue(makeShop({ events: [{ ...shop.events[0], conditionsShort: { square: "x", story: "y" } }] }));
    const res = await post({ shopId: "s1", eventId: "e1", versions: { square: "" } });
    expect(res.status).toBe(200);
    expect(vi.mocked(db.updateShop).mock.calls[0][1].events?.[0].conditionsShort).toEqual({ story: "y" });
  });
});
