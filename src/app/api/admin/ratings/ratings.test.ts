import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/types";
import { summarize } from "@/lib/admin/ratingKinds";

/**
 * 디자인 평가 (/api/admin/ratings): 관리자만 저장·집계, 설계는 normalizePlan 으로 걸러 저장, 좋음이면 이유는 비움.
 */

vi.mock("@/lib/auth/session", () => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/admin/ratings", () => ({
  saveRating: vi.fn(async () => "a".repeat(20)),
  ratingSummary: vi.fn(async () => summarize([])),
  tasteFor: vi.fn(async () => "<taste_guide>…</taste_guide>"),
}));

const session = await import("@/lib/auth/session");
const store = await import("@/lib/admin/ratings");
const route = await import("./route");

const NOW = "2026-11-11T00:00:00.000Z";
const owner: SessionUser = {
  uid: "u1",
  role: "owner",
  name: "원장",
  email: "o@example.com",
  phone: "",
  createdAt: NOW,
};
const manager: SessionUser = {
  uid: "m1",
  role: "manager",
  name: "관리자",
  email: "m@example.com",
  phone: "",
  createdAt: NOW,
};
const plan = {
  direction: "info_rich",
  photoStyle: "trend_event",
  photo: "none",
  photoShare: 40,
  bg: "#fff5ec",
  bg2: "#ffd3bf",
  ink: "#3a1c14",
  accent: "#ff6547",
  onAccent: "#ffffff",
  titleFont: "bubble",
  titleSize: "l",
  titleAlign: "center",
  titleStyle: "accent_line2",
  blocks: ["label", "checklist", "period", "contact_band"],
  decor: "none",
  hero: "jar",
  compose: "badge",
};
const body = {
  industry: "skin",
  purpose: "event",
  sizeId: "xbanner",
  variant: 0,
  good: false,
  reasons: ["color", "color", "busy"],
  memo: " 너무 진함 ",
  plan,
  title: "가을 피부 수분 충전",
};
const post = (b: unknown) =>
  new Request("http://localhost:3000/api/admin/ratings", {
    method: "POST",
    headers: {
      host: "localhost:3000",
      "content-type": "application/json",
      origin: "http://localhost:3000",
    },
    body: JSON.stringify(b),
  });

describe("디자인 평가 API", () => {
  beforeEach(() => vi.clearAllMocks());

  it("원장님 계정은 막고 아무것도 저장하지 않는다", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(owner);
    expect((await route.POST(post(body))).status).toBe(403);
    expect((await route.GET()).status).toBe(403);
    expect(store.saveRating).not.toHaveBeenCalled();
  });

  it("관리자는 저장한다 (이유 중복 제거, 메모 다듬기, 설계는 걸러서)", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(manager);
    const res = await route.POST(post(body));
    expect(res.status).toBe(200);
    const [input, uid] = vi.mocked(store.saveRating).mock.calls[0];
    expect(uid).toBe("m1");
    expect(input.reasons).toEqual(["color", "busy"]);
    expect(input.memo).toBe("너무 진함");
    expect(input.plan.hero).toBe("jar");
    expect(input.font).toBe("bagel");
  });

  it("모르는 업종·이유·크기는 받지 않는다", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(manager);
    expect((await route.POST(post({ ...body, industry: "casino" }))).status).toBe(400);
    expect((await route.POST(post({ ...body, reasons: ["ugly"] }))).status).toBe(400);
    expect((await route.POST(post({ ...body, sizeId: "banner5000" }))).status).toBe(400);
    expect(store.saveRating).not.toHaveBeenCalled();
  });
});

describe("평가 집계", () => {
  it("업종별 평가 수·좋음 수·별로 이유를 센다", () => {
    const s = summarize([
      { industry: "skin", good: true },
      { industry: "skin", good: false, reasons: ["color", "busy"] },
      { industry: "food", good: false, reasons: ["color"] },
      { industry: "skin", good: true, reasons: ["color"] },
    ]);
    expect(s.total).toBe(4);
    expect(s.good).toBe(2);
    expect(s.reasons).toEqual({ color: 2, busy: 1 });
    expect(s.byIndustry[0]).toEqual({
      industry: "skin",
      total: 3,
      good: 2,
      reasons: { color: 1, busy: 1 },
    });
  });

  it("재는 코드 결과와 사람 평가가 맞는지 센다 (잰 결과가 없는 평가는 빼고)", () => {
    const zero = { overlap: 0, edge: 0, contrast: 0 };
    const s = summarize([
      { industry: "skin", good: true, measure: zero },
      { industry: "skin", good: false, reasons: ["color"], measure: zero },
      { industry: "skin", good: false, reasons: ["overlap"], measure: { ...zero, overlap: 2 } },
      { industry: "skin", good: true, measure: { ...zero, contrast: 1 } },
      { industry: "food", good: false, reasons: ["overlap"] },
    ]);
    expect(s.agree).toEqual({
      pass: 2,
      passGood: 1,
      fail: 2,
      failBad: 1,
      overlap: 1,
      overlapAgree: 1,
    });
  });
});

describe("평가 반영 미리보기", () => {
  it("업종을 주면 그 업종 취향 안내도 돌려주고, 모르는 업종이면 읽지 않는다", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(manager);
    const ok = await route.GET(
      new Request(
        "http://localhost:3000/api/admin/ratings?industry=skin&size=xbanner&purpose=event",
      ),
    );
    expect((await ok.json()).guide).toContain("taste_guide");
    expect(store.tasteFor).toHaveBeenCalledWith(
      "skin",
      { sizeId: "xbanner", purpose: "event" },
      true,
    );
    vi.mocked(store.tasteFor).mockClear();
    const none = await route.GET(
      new Request("http://localhost:3000/api/admin/ratings?industry=casino"),
    );
    expect((await none.json()).guide).toBe("");
    expect(store.tasteFor).not.toHaveBeenCalled();
  });
});
