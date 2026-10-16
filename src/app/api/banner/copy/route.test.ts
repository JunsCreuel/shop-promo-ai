import { beforeEach, describe, expect, it, vi } from "vitest";
import { activeSubscription, dbMock, jsonRequest, manager, otherOwner, owner } from "@/lib/banner/testing/mocks";
import { makeEntry, makeShop } from "@/lib/banner/testing/fixtures";

vi.mock("@/lib/firebase/admin", () => ({ db: {}, auth: {}, bucket: {}, adminApp: {} }));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/db/shops", () => ({ getShop: vi.fn(), getShopByOwnerUid: vi.fn() }));
vi.mock("@/lib/db", () => dbMock());

const session = await import("@/lib/auth/session");
const shops = await import("@/lib/db/shops");
const db = await import("@/lib/db");
const { POST } = await import("./route");

const shop = makeShop();
const post = (body: unknown, headers?: Record<string, string>) => POST(jsonRequest("/api/banner/copy", body, headers));
const eventBody = { shopId: "s1", bannerType: "event", targetId: "e1", sizes: { square: { title: { text: "첫 방문 이벤트", generationId: "g1" } } } };

beforeEach(() => {
  vi.mocked(session.getSessionUser).mockReset().mockResolvedValue(owner);
  vi.mocked(shops.getShop).mockReset().mockResolvedValue(shop);
  vi.mocked(db.getSubscription).mockReset().mockResolvedValue(activeSubscription as never);
  vi.mocked(db.getGeneration).mockReset().mockResolvedValue(null);
  vi.mocked(db.setBannerEntry).mockReset().mockResolvedValue(undefined);
  // 저장한 값을 그대로 다시 읽어 준다
  vi.mocked(db.getBannerEntry).mockReset().mockImplementation(async () => {
    const call = vi.mocked(db.setBannerEntry).mock.calls.at(-1);
    return call ? { ...makeEntry("event", "x", {}), ...call[1], p9: makeEntry("event", "x", {}).p9, updatedAt: "now" } : null;
  });
});

describe("POST /api/banner/copy 권한", () => {
  it("로그인 안 했으면 401", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(null);
    expect((await post(eventBody)).status).toBe(401);
  });
  it("다른 원장님은 403 (저장 안 함)", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(otherOwner);
    expect((await post(eventBody)).status).toBe(403);
    expect(db.setBannerEntry).not.toHaveBeenCalled();
  });
  it("매니저는 프리미엄 가게만 대신 저장", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(manager);
    const res = await post(eventBody);
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ code: "plan_not_allowed" });
    vi.mocked(shops.getShop).mockResolvedValue(makeShop({ plan: "premium" }));
    expect((await post(eventBody)).status).toBe(200);
  });
  it("구독이 없는 원장님은 403", async () => {
    vi.mocked(db.getSubscription).mockResolvedValue(null);
    expect((await post(eventBody)).status).toBe(403);
  });
  it("다른 사이트에서 보낸 요청은 403, JSON 이 아니면 415", async () => {
    expect((await post(eventBody, { Origin: "https://evil.example" })).status).toBe(403);
    expect((await post(eventBody, { "Content-Type": "text/plain" })).status).toBe(415);
  });
});

describe("POST /api/banner/copy 저장", () => {
  it("AI 후보가 정말 그 가게 생성 기록에 있으면 source: ai, 아니면 owner", async () => {
    vi.mocked(db.getGeneration).mockResolvedValue({
      id: "g1",
      promptId: "P3",
      output: { sizes: [{ size: "square", slots: [{ slotId: "title", candidates: ["첫 방문 이벤트"] }] }] },
    } as never);
    const res = await post({
      ...eventBody,
      sizes: { square: { title: { text: "첫 방문 이벤트", generationId: "g1" }, subtitle: { text: "직접 쓴 부제", generationId: "g1" } } },
    });
    expect(res.status).toBe(200);
    expect(db.getGeneration).toHaveBeenCalledWith("s1", "g1");
    const saved = vi.mocked(db.setBannerEntry).mock.calls[0][1];
    expect(saved.sizes.square?.title).toMatchObject({ text: "첫 방문 이벤트", source: "ai", generationId: "g1" });
    expect(saved.sizes.square?.subtitle).toMatchObject({ text: "직접 쓴 부제", source: "owner", generationId: null });
  });

  it("없는 생성 기록 id 를 보내면 owner 로 저장", async () => {
    await post(eventBody);
    expect(vi.mocked(db.setBannerEntry).mock.calls[0][1].sizes.square?.title).toMatchObject({ source: "owner", generationId: null });
  });

  it("다른 가게의 이벤트·사진이면 거절", async () => {
    expect((await post({ ...eventBody, targetId: "e9" })).status).toBe(404);
    expect((await post({ ...eventBody, photoId: "p9" })).status).toBe(400);
    expect(db.setBannerEntry).not.toHaveBeenCalled();
  });

  it("글자 수를 넘으면 400 과 이유", async () => {
    const res = await post({ ...eventBody, sizes: { square: { title: { text: "가".repeat(13) } } } });
    expect(res.status).toBe(400);
    expect((await res.json()).message).toContain("12자");
  });

  it("새 공지는 서버가 id 를 만들고, 공지 내용 없이는 못 만든다", async () => {
    expect((await post({ shopId: "s1", bannerType: "notice", sizes: {} })).status).toBe(400);
    const res = await post({ shopId: "s1", bannerType: "notice", notice: { kind: "휴무", text: "쉬어요", startDate: null, endDate: null }, sizes: {} });
    expect(res.status).toBe(200);
    const saved = vi.mocked(db.setBannerEntry).mock.calls[0][1];
    expect(saved.targetId).toMatch(/^n_[a-z0-9]{8}$/);
    expect(saved.notice).toMatchObject({ kind: "휴무", text: "쉬어요" });
  });

  it("없는 공지 id 는 404", async () => {
    expect((await post({ shopId: "s1", bannerType: "notice", targetId: "n_00000000", sizes: {} })).status).toBe(404);
    expect((await post({ shopId: "s1", bannerType: "notice", targetId: "e1", sizes: {} })).status).toBe(404);
  });

  it("메뉴판은 targetId 를 무시하고 menuBoard 로", async () => {
    await post({ shopId: "s1", bannerType: "menuBoard", targetId: "e1", sizes: { square: { header: { text: "관리 메뉴" } } } });
    expect(vi.mocked(db.setBannerEntry).mock.calls[0][1].targetId).toBe("menuBoard");
  });
});
