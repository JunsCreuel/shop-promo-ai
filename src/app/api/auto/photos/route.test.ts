import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/types";

/**
 * P-008 R2 (2026-11-25 팀장 결정): 차감은 2단계 "만들기"에서 그대로 하되, 사진 고르기·"이 글로 만들까요?"에서 새로고침하거나 나갔다 오면
 * 쓴 횟수·사진을 잃었다 → 같은 쿠폰(7일)으로 다시 부르면 저장해 둔 사진을 돌려준다 (다시 그리지 않고, 쿠폰 사진 한 벌을 또 쓰지 않음).
 */
vi.mock("@/lib/taste/store", () => ({
  getTaste: vi.fn(async () => ({ picks: [], look: null })),
  keepPicks: vi.fn(),
}));
vi.mock("@/lib/auth/guards", () => ({ requireApiUser: vi.fn() }));
vi.mock("@/lib/credits/credits", () => ({ spendPhotoSet: vi.fn(), refundPhotoSet: vi.fn() }));
vi.mock("@/lib/security/rateLimit", () => ({ rateLimit: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/auto/imageGen", () => ({ isImageConfigured: () => true }));
vi.mock("@/lib/auto/fullRender", () => ({ FULL_ASPECTS: ["1:1", "4:5", "3:4", "16:9", "9:16"] }));
vi.mock("@/lib/auto/photoFirst", () => ({
  PHOTO_INDUSTRIES: ["food", "cafe"],
  renderPhotos: vi.fn(),
}));
vi.mock("@/lib/admin/usage", () => ({ recordCost: vi.fn() }));
vi.mock("@/lib/auto/ticketPhotos", () => ({
  saveTicketPhotos: vi.fn(async () => undefined),
  loadTicketPhotos: vi.fn(),
}));

const guards = await import("@/lib/auth/guards");
const credits = await import("@/lib/credits/credits");
const photoFirst = await import("@/lib/auto/photoFirst");
const store = await import("@/lib/auto/ticketPhotos");
const { POST } = await import("./route");

const owner: SessionUser = {
  uid: "u1",
  role: "owner",
  name: "",
  email: "",
  phone: "",
  createdAt: "",
};
const TICKET = "abcdefghijklmnopqrstuvwxyz";
const request = () =>
  new Request("http://localhost:3000/api/auto/photos", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
      host: "localhost:3000",
    },
    body: JSON.stringify({
      ticket: TICKET,
      industryId: "food",
      subject: "kimchi stew",
      aspect: "3:4",
    }),
  });

beforeEach(() => {
  vi.mocked(guards.requireApiUser).mockReset().mockResolvedValue(owner);
  vi.mocked(credits.spendPhotoSet).mockReset();
  vi.mocked(photoFirst.renderPhotos)
    .mockReset()
    .mockResolvedValue(["data:image/jpeg;base64,AAAA", "data:image/jpeg;base64,BBBB"]);
  vi.mocked(store.saveTicketPhotos).mockReset().mockResolvedValue(undefined);
  vi.mocked(store.loadTicketPhotos).mockReset().mockResolvedValue(null);
});

describe("POST /api/auto/photos — 이어서 하기 (R2)", () => {
  it("처음: 사진 한 벌을 쓰고 그린 뒤 쿠폰에 저장한다", async () => {
    vi.mocked(credits.spendPhotoSet).mockResolvedValue({ ok: true, ticket: TICKET });
    const res = await POST(request());
    expect(res.status).toBe(200);
    expect(store.saveTicketPhotos).toHaveBeenCalledWith("u1", TICKET, [
      "data:image/jpeg;base64,AAAA",
      "data:image/jpeg;base64,BBBB",
    ]);
  });

  it("다시 왔을 때(사진 한 벌을 이미 씀): 저장한 사진을 돌려주고 다시 그리지 않는다", async () => {
    vi.mocked(credits.spendPhotoSet).mockResolvedValue({ ok: false });
    vi.mocked(store.loadTicketPhotos).mockResolvedValue(["data:image/jpeg;base64,AAAA", null]);
    const res = await POST(request());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      photos: ["data:image/jpeg;base64,AAAA", null],
      resumed: true,
    });
    expect(photoFirst.renderPhotos).not.toHaveBeenCalled();
    expect(store.loadTicketPhotos).toHaveBeenCalledWith("u1", TICKET);
  });

  it("저장한 사진도 없으면 예전처럼 409 (화면은 사진 없이)", async () => {
    vi.mocked(credits.spendPhotoSet).mockResolvedValue({ ok: false });
    const res = await POST(request());
    expect(res.status).toBe(409);
    expect(photoFirst.renderPhotos).not.toHaveBeenCalled();
  });

  it("저장이 실패해도 사진은 손님에게 준다", async () => {
    vi.mocked(credits.spendPhotoSet).mockResolvedValue({ ok: true, ticket: TICKET });
    vi.mocked(store.saveTicketPhotos).mockRejectedValue(new Error("storage"));
    expect((await POST(request())).status).toBe(200);
  });
});
