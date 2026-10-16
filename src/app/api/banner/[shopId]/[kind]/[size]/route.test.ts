import { beforeEach, describe, expect, it, vi } from "vitest";
import { activeSubscription, dbMock, manager, otherOwner, owner } from "@/lib/banner/testing/mocks";
import { makeEntry, makeShop } from "@/lib/banner/testing/fixtures";

vi.mock("@/lib/firebase/admin", () => ({ db: {}, auth: {}, bucket: {}, adminApp: {} }));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/db/shops", () => ({ getShop: vi.fn(), getShopByOwnerUid: vi.fn() }));
vi.mock("@/lib/db", () => dbMock());
vi.mock("@/lib/banner/photo", () => ({ loadPhotoDataUri: vi.fn().mockResolvedValue(null) }));

const session = await import("@/lib/auth/session");
const shops = await import("@/lib/db/shops");
const db = await import("@/lib/db");
const { GET } = await import("./route");

const shop = makeShop();

function get(shopId: string, kind: string, size: string, query = "") {
  const request = new Request(`http://localhost:3000/api/banner/${shopId}/${kind}/${size}${query}`);
  return GET(request, { params: Promise.resolve({ shopId, kind, size }) });
}

beforeEach(() => {
  vi.mocked(session.getSessionUser).mockReset().mockResolvedValue(owner);
  vi.mocked(shops.getShop).mockReset().mockImplementation(async (id: string) => (id === "s1" ? shop : null));
  vi.mocked(db.getSubscription).mockReset().mockResolvedValue(activeSubscription as never);
  vi.mocked(db.getBannerEntry).mockReset().mockResolvedValue(null);
});

describe("GET /api/banner/[shopId]/[kind]/[size] 권한", () => {
  it("로그인 안 했으면 401", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(null);
    expect((await get("s1", "event", "square", "?target=e1")).status).toBe(401);
  });

  it("다른 원장님(owner2)이면 403 — 남의 가게 배너를 볼 수 없다", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(otherOwner);
    const res = await get("s1", "event", "square", "?target=e1");
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ ok: false, code: "forbidden" });
  });

  it("구독이 없거나 끝난 원장님은 403", async () => {
    vi.mocked(db.getSubscription).mockResolvedValue(null);
    expect((await get("s1", "menuBoard", "square")).status).toBe(403);
  });

  it("매니저는 어느 가게든 볼 수 있다 (구독 상관없이)", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(manager);
    vi.mocked(db.getSubscription).mockResolvedValue(null);
    expect((await get("s1", "menuBoard", "square")).status).toBe(200);
  });
});

describe("GET 주소 검사", () => {
  it.each([
    ["s1", "poster", "square", "?target=e1"],
    ["s1", "event", "huge", "?target=e1"],
    ["s1", "event", "square", ""],
    ["s1", "event", "square", "?target=../x"],
    ["s1", "event", "square", "?target=nope"],
    ["s1", "notice", "square", "?target=n_12345678"],
    ["bad.id", "menuBoard", "square", ""],
    ["missing", "menuBoard", "square", ""],
  ])("%s/%s/%s%s → 404", async (shopId, kind, size, query) => {
    expect((await get(shopId, kind, size, query)).status).toBe(404);
  });
});

describe("GET PNG", () => {
  it("이벤트 배너 PNG, 그 사람만 보는 응답", async () => {
    vi.mocked(db.getBannerEntry).mockResolvedValue(makeEntry("event", "e1", { square: { title: "첫 방문 이벤트" } }));
    const res = await get("s1", "event", "square", "?target=e1");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("content-disposition")).toBeNull();
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect(bytes[1]).toBe(0x50); // "P"NG
  }, 30_000);

  it("download=1 이면 파일 이름을 붙여 내려받기", async () => {
    const res = await get("s1", "menuBoard", "story", "?download=1");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toContain("attachment;");
    expect(res.headers.get("content-disposition")).toContain(encodeURIComponent("예시피부관리실_메뉴가격표_1080x1920.png"));
  }, 30_000);

  it("저장된 공지가 있으면 공지 배너", async () => {
    vi.mocked(db.getBannerEntry).mockResolvedValue(
      makeEntry("notice", "n_12345678", {}, { notice: { kind: "휴무", text: "쉬어 갑니다", startDate: "2026-10-26", endDate: null } }),
    );
    const res = await get("s1", "notice", "portrait", "?target=n_12345678");
    expect(res.status).toBe(200);
    expect(vi.mocked(db.getBannerEntry)).toHaveBeenCalledWith("s1", "notice", "n_12345678");
  }, 30_000);
});
