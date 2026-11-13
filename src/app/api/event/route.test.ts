import { beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/lib/http";
import type { SessionUser } from "@/lib/types";

/** POST /api/event 단위 테스트 (로그인·Firestore 는 가짜로 바꾼다) */
vi.mock("@/lib/auth/guards", () => ({ requireApiUser: vi.fn() }));
vi.mock("@/lib/event/store", () => ({ EVENT_ID_RE: /^[A-Za-z0-9]{10,40}$/, saveStoreAndEvent: vi.fn(), saveTreatmentCatalog: vi.fn(async () => undefined) }));

const guards = await import("@/lib/auth/guards");
const store = await import("@/lib/event/store");
const { POST } = await import("./route");

const owner: SessionUser = { uid: "u1", role: "owner", name: "", email: "", phone: "", createdAt: "" };
const body = {
  store: { name: "라온 에스테틱", area: "용호동", phone: "01012345678", address: "", naverBookingUrl: "" },
  event: { treatments: [{ name: "수분 관리", regularPrice: "70,000", eventPrice: "39,000" }], target: "첫 방문 고객, 1인 1회", startDate: "", endDate: "2099-12-31", booking: "phone", intro: "", notice: "" },
};

function request(data: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost:3000/api/event", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost:3000", host: "localhost:3000", ...headers },
    body: JSON.stringify(data),
  });
}

beforeEach(() => {
  vi.mocked(guards.requireApiUser).mockReset().mockResolvedValue(owner);
  vi.mocked(store.saveStoreAndEvent).mockReset().mockResolvedValue({ storeId: "store1", eventId: "event12345" });
});

describe("POST /api/event", () => {
  it("검사를 통과하면 정리한 값과 facts 로 저장한다", async () => {
    const res = await POST(request(body));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toMatchObject({ ok: true, storeId: "store1", eventId: "event12345" });
    expect(json.facts.treatments[0]).toMatchObject({ name: "수분 관리", eventPrice: "39,000원", regularPrice: "70,000원", discount: "44%" });
    expect(json.facts.phone).toBe("010-1234-5678");
    const [uid, s, e, facts, eventId] = vi.mocked(store.saveStoreAndEvent).mock.calls[0];
    expect(uid).toBe("u1");
    expect(s.phone).toBe("01012345678");
    expect(e.treatments[0]).toEqual({ name: "수분 관리", regularPrice: 70000, eventPrice: 39000, durationMin: null, steps: [], recommend: "" });
    expect(store.saveTreatmentCatalog).toHaveBeenCalledWith("store1", e.treatments);
    expect(facts.booking).toBe("전화 예약");
    expect(eventId).toBeUndefined();
  });

  it("고칠 행사 id 를 넘긴다", async () => {
    await POST(request({ ...body, eventId: "event12345" }));
    expect(vi.mocked(store.saveStoreAndEvent).mock.calls[0][4]).toBe("event12345");
  });

  it("칸이 틀리면 400 + 칸별 오류, 저장 안 함", async () => {
    const res = await POST(request({ ...body, store: { ...body.store, phone: "123" }, event: { ...body.event, booking: "" } }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.fieldErrors).toMatchObject({ "store.phone": expect.any(String), "event.booking": expect.any(String) });
    expect(store.saveStoreAndEvent).not.toHaveBeenCalled();
  });

  it("이상한 행사 id 는 400", async () => {
    const res = await POST(request({ ...body, eventId: "../x" }));
    expect(res.status).toBe(400);
    expect(store.saveStoreAndEvent).not.toHaveBeenCalled();
  });

  it("로그인 안 했으면 401", async () => {
    vi.mocked(guards.requireApiUser).mockRejectedValue(new HttpError(401, "unauthorized", "로그인이 필요해요."));
    const res = await POST(request(body));
    expect(res.status).toBe(401);
  });

  it("다른 사이트에서 온 요청은 403", async () => {
    const res = await POST(request(body, { origin: "https://evil.example" }));
    expect(res.status).toBe(403);
    expect(store.saveStoreAndEvent).not.toHaveBeenCalled();
  });
});
