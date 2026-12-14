import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ session: vi.fn(), caller: vi.fn(), original: vi.fn(), picture: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: m.session }));
vi.mock("@/lib/app/device", () => ({ appCaller: m.caller }));
vi.mock("@/lib/clients/store", () => ({ draftOriginal: m.original, proofPicture: m.picture }));

import { GET } from "./route";

const get = (query = "") => GET(new Request(`http://localhost/api/app/proofs/proof1/image${query}`), { params: Promise.resolve({ id: "proof1" }) });

beforeEach(() => {
  vi.clearAllMocks();
  m.session.mockResolvedValue(null);
  m.caller.mockResolvedValue({ user: { role: "owner" }, client: { id: "shop_test_1", paid: true } });
  m.picture.mockResolvedValue({ buf: Buffer.from("marked"), type: "image/jpeg" });
  m.original.mockResolvedValue({ buf: Buffer.from("original"), type: "image/jpeg" });
});

describe("시안 그림 주소", () => {
  it("사장님은 어떻게 불러도 원본을 받지 못한다", async () => {
    expect((await get("?original=1")).status).toBe(404);
    expect((await get("?original=1&client=shop_test_1")).status).toBe(404);
    m.session.mockResolvedValue({ role: "owner" });
    expect((await get("?original=1&client=shop_test_1")).status).toBe(404);
    expect(m.original).not.toHaveBeenCalled();
    expect(await (await get("?dl=1")).text()).toBe("marked");
  });

  it("관리 서비스 이용 여부를 넘겨 무료 가게의 기초 시안을 막는다", async () => {
    m.caller.mockResolvedValue({ user: { role: "owner" }, client: { id: "shop_test_1", paid: false } });
    m.picture.mockResolvedValue(null);
    expect((await get()).status).toBe(404);
    expect(m.picture).toHaveBeenCalledWith("shop_test_1", "proof1", false);
  });

  it("관리자는 워터마크본과 원본을 다 받는다", async () => {
    m.session.mockResolvedValue({ role: "manager" });
    expect(await (await get("?client=shop_test_1")).text()).toBe("marked");
    expect(await (await get("?client=shop_test_1&original=1")).text()).toBe("original");
  });
});
