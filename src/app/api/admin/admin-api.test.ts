import { beforeEach, describe, expect, it, vi } from "vitest";
import { shopSchema, visitSchema, type SessionUser, type Shop, type Visit } from "@/lib/types";

/**
 * /api/admin/* 단위 테스트 (Firestore·로그인은 가짜로 바꾼다).
 * - 로그인 안 함 → 401, 원장님(자기 가게라도) → 403, 다른 사이트 요청 → 403, 그리고 아무것도 저장하지 않음
 * - 매니저: 메모·방문 기록·월간 계획/리포트 저장, 가게 범위 확인, 요금제 확인, 작업 기록(내용 없이)
 * 실제 에뮬레이터에서의 확인은 tests/e2e/admin.spec.ts.
 */

vi.mock("@/lib/auth/session", () => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/db/shops", () => ({ getShop: vi.fn(), getShopByOwnerUid: vi.fn() }));
vi.mock("@/lib/db", () => ({
  updateShop: vi.fn(),
  createVisit: vi.fn(),
  getVisit: vi.fn(),
  updateVisit: vi.fn(),
  deleteVisit: vi.fn(),
  listVisitsByShop: vi.fn(),
  listUsersByRole: vi.fn(),
  getGeneration: vi.fn(),
  getMonthly: vi.fn(),
  upsertMonthly: vi.fn(),
}));
vi.mock("@/lib/admin/audit", () => ({ recordAdminAuditSafe: vi.fn() }));

const session = await import("@/lib/auth/session");
const shops = await import("@/lib/db/shops");
const db = await import("@/lib/db");
const audit = await import("@/lib/admin/audit");
const memoRoute = await import("./shops/[id]/memo/route");
const visitsRoute = await import("./shops/[id]/visits/route");
const visitRoute = await import("./shops/[id]/visits/[visitId]/route");
const monthlyRoute = await import("./shops/[id]/monthly/[yearMonth]/route");
const planRoute = await import("./shops/[id]/monthly/[yearMonth]/plan/route");
const reportRoute = await import("./shops/[id]/monthly/[yearMonth]/report/route");

const NOW = "2026-10-16T00:00:00.000Z";
const owner: SessionUser = { uid: "u1", role: "owner", name: "박지은", email: "o@example.com", phone: "", createdAt: NOW };
const manager: SessionUser = { uid: "m1", role: "manager", name: "김하늘", email: "m@example.com", phone: "", createdAt: NOW };
const premium: Shop = shopSchema.parse({
  id: "s1",
  ownerUid: "u1",
  plan: "premium",
  name: "가게",
  photos: [{ id: "p1", kind: "interior", role: "hero", note: "창가", storagePath: "x", url: "x", order: 0 }],
  managerMemo: "예전 메모",
  createdAt: NOW,
  updatedAt: NOW,
});
const lite: Shop = { ...premium, id: "s2", plan: "lite" };
const visit: Visit = visitSchema.parse({ id: "v1", shopId: "s1", managerUid: "m1", date: "2026-10-16", createdAt: NOW, updatedAt: NOW });

const emptyNotes = { atmosphere: "", signature: "", ownerConcerns: "", monthSchedule: "", photosTaken: [], placeCheck: "", instagramCheck: "", other: "" };
const visitBody = { date: "2026-10-16", notes: "메모", visitNotes: emptyNotes, todo: [{ text: "할 일", done: false }], nextVisitAt: "2026-11-15" };
const p7Output = {
  monthGoal: { goal: "목표", reason: "이유" },
  setupTasks: [],
  weeks: [{ weekIndex: 1, theme: "주제", instagramPosts: [], banners: [], placeNews: [] }],
  ownerAsks: [],
  checkMetrics: [],
  nextVisitChecks: [],
};
const p8Output = { kakaoMessage: "안녕하세요", nextMonthSuggestions: [], numbersUsed: [] };

function req(method: string, body?: unknown, origin = "http://localhost:3000") {
  const headers: Record<string, string> = { host: "localhost:3000", origin };
  if (body !== undefined) headers["content-type"] = "application/json";
  return new Request("http://localhost:3000/api/admin/x", { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}
// 라우트의 두 번째 인자 (params 는 Promise)
const ctx = <T extends Record<string, string>>(params: T) => ({ params: Promise.resolve(params) }) as never;

type Handler = (request: Request, context: never) => Promise<Response>;
interface Case {
  name: string;
  handler: Handler;
  method: string;
  params: Record<string, string>;
  body?: unknown;
}
const ALL_ROUTES: Case[] = [
  { name: "PUT memo", handler: memoRoute.PUT, method: "PUT", params: { id: "s1" }, body: { managerMemo: "x" } },
  { name: "GET visits", handler: visitsRoute.GET, method: "GET", params: { id: "s1" } },
  { name: "POST visits", handler: visitsRoute.POST, method: "POST", params: { id: "s1" }, body: visitBody },
  { name: "PATCH visit", handler: visitRoute.PATCH, method: "PATCH", params: { id: "s1", visitId: "v1" }, body: { notes: "x" } },
  { name: "DELETE visit", handler: visitRoute.DELETE, method: "DELETE", params: { id: "s1", visitId: "v1" } },
  { name: "GET monthly", handler: monthlyRoute.GET, method: "GET", params: { id: "s1", yearMonth: "2026-10" } },
  { name: "PATCH monthly", handler: monthlyRoute.PATCH, method: "PATCH", params: { id: "s1", yearMonth: "2026-10" }, body: { managerNotes: "x" } },
  { name: "POST plan", handler: planRoute.POST, method: "POST", params: { id: "s1", yearMonth: "2026-10" }, body: { generationId: "g1" } },
  {
    name: "PUT plan",
    handler: planRoute.PUT,
    method: "PUT",
    params: { id: "s1", yearMonth: "2026-10" },
    body: { edits: { monthGoal: { goal: "a", reason: "b" }, weeks: [], setupTasks: [], ownerAsks: [], checkMetrics: [], nextVisitChecks: [] }, status: "draft", baseGenerationId: "g1" },
  },
  { name: "POST report", handler: reportRoute.POST, method: "POST", params: { id: "s1", yearMonth: "2026-10" }, body: { generationId: "g2" } },
  {
    name: "PUT report",
    handler: reportRoute.PUT,
    method: "PUT",
    params: { id: "s1", yearMonth: "2026-10" },
    body: { kakaoMessage: "x", nextMonthSuggestions: [], status: "draft", baseGenerationId: "g2" },
  },
];

const WRITES = [db.updateShop, db.createVisit, db.updateVisit, db.deleteVisit, db.upsertMonthly] as const;

beforeEach(() => {
  vi.mocked(session.getSessionUser).mockReset().mockResolvedValue(manager);
  vi.mocked(shops.getShop).mockReset().mockImplementation(async (id) => (id === "s1" ? premium : id === "s2" ? lite : null));
  for (const fn of Object.values(db)) vi.mocked(fn as (...a: unknown[]) => unknown).mockReset();
  vi.mocked(audit.recordAdminAuditSafe).mockReset().mockResolvedValue(undefined);
  vi.mocked(db.listUsersByRole).mockResolvedValue([{ ...manager }]);
  vi.mocked(db.listVisitsByShop).mockResolvedValue([visit]);
  vi.mocked(db.getVisit).mockResolvedValue(visit);
  vi.mocked(db.updateShop).mockImplementation(async (_id, patch) => shopSchema.parse({ ...premium, ...patch }));
  vi.mocked(db.createVisit).mockImplementation(async (input) => visitSchema.parse({ ...input, id: "v2", createdAt: NOW, updatedAt: NOW }));
  vi.mocked(db.updateVisit).mockImplementation(async (id, patch) => visitSchema.parse({ ...visit, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)), id }));
  vi.mocked(db.getMonthly).mockResolvedValue(null);
  vi.mocked(db.upsertMonthly).mockImplementation(async () => ({}) as never);
});

function expectNoWrites() {
  for (const fn of WRITES) expect(fn).not.toHaveBeenCalled();
  expect(audit.recordAdminAuditSafe).not.toHaveBeenCalled();
}

describe("모든 /api/admin 라우트: 매니저가 아니면 거절", () => {
  it.each(ALL_ROUTES)("$name — 로그인 안 했으면 401", async ({ handler, method, params, body }) => {
    vi.mocked(session.getSessionUser).mockResolvedValue(null);
    const res = await handler(req(method, body), ctx(params));
    expect(res.status).toBe(401);
    expectNoWrites();
  });

  it.each(ALL_ROUTES)("$name — 원장님은 자기 가게라도 403", async ({ handler, method, params, body }) => {
    vi.mocked(session.getSessionUser).mockResolvedValue(owner);
    const res = await handler(req(method, body), ctx(params));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ ok: false, code: "forbidden" });
    expect(shops.getShop).not.toHaveBeenCalled();
    expectNoWrites();
  });

  it.each(ALL_ROUTES.filter((c) => c.method !== "GET"))("$name — 다른 사이트에서 온 요청은 403", async ({ handler, method, params, body }) => {
    const res = await handler(req(method, body, "https://evil.example"), ctx(params));
    expect(res.status).toBe(403);
    expectNoWrites();
  });

  it.each(ALL_ROUTES)("$name — 없는 가게는 404", async ({ handler, method, params, body }) => {
    const res = await handler(req(method, body), ctx({ ...params, id: "nope" }));
    expect(res.status).toBe(404);
    expectNoWrites();
  });

  it("가게 id 에 경로 문자가 있으면 가게를 읽기 전에 404", async () => {
    const res = await memoRoute.PUT(req("PUT", { managerMemo: "x" }), ctx({ id: "s1/monthly/2026-10" }));
    expect(res.status).toBe(404);
    expect(shops.getShop).not.toHaveBeenCalled();
  });
});

describe("매니저 메모", () => {
  it("정리한 메모만 저장하고, 작업 기록에는 내용을 남기지 않는다", async () => {
    const res = await memoRoute.PUT(req("PUT", { managerMemo: " 계좌이체\u0007 확인 ", plan: "premium" }), ctx({ id: "s1" }));
    expect(res.status).toBe(200);
    expect(db.updateShop).toHaveBeenCalledWith("s1", { managerMemo: "계좌이체 확인" });
    expect(audit.recordAdminAuditSafe).toHaveBeenCalledWith({ managerUid: "m1", shopId: "s1", action: "memo.update" });
    expect(JSON.stringify(vi.mocked(audit.recordAdminAuditSafe).mock.calls)).not.toContain("계좌이체");
  });

  it("JSON 이 아니면 415", async () => {
    const request = new Request("http://localhost:3000/x", {
      method: "PUT",
      headers: { host: "localhost:3000", origin: "http://localhost:3000", "content-type": "text/plain" },
      body: "managerMemo=x",
    });
    const res = await memoRoute.PUT(request, ctx({ id: "s1" }));
    expect(res.status).toBe(415);
    expectNoWrites();
  });
});

describe("방문 기록", () => {
  it("남긴 매니저·가게는 로그인·주소로 정한다 (본문 값 무시)", async () => {
    const res = await visitsRoute.POST(req("POST", { ...visitBody, managerUid: "evil", shopId: "s2" }), ctx({ id: "s1" }));
    expect(res.status).toBe(200);
    const input = vi.mocked(db.createVisit).mock.calls[0][0];
    expect(input).toMatchObject({ shopId: "s1", managerUid: "m1", date: "2026-10-16" });
    expect(input.todo?.[0].id).toBeTruthy();
    const json = await res.json();
    expect(json.visit).not.toHaveProperty("shopId");
    expect(json.visit).not.toHaveProperty("managerUid");
    expect(audit.recordAdminAuditSafe).toHaveBeenCalledWith(expect.objectContaining({ action: "visit.create", shopId: "s1", targetId: "v2" }));
  });

  it("라이트 가게에는 방문 기록을 남길 수 없다 (403 plan_not_allowed)", async () => {
    const res = await visitsRoute.POST(req("POST", visitBody), ctx({ id: "s2" }));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ code: "plan_not_allowed" });
    expectNoWrites();
  });

  it("가게에 없는 사진은 거절", async () => {
    const body = { ...visitBody, visitNotes: { ...emptyNotes, photosTaken: [{ id: "zz", note: "" }] } };
    const res = await visitsRoute.POST(req("POST", body), ctx({ id: "s1" }));
    expect(res.status).toBe(400);
    expectNoWrites();
  });

  it("다른 가게의 방문 기록은 주소의 가게로 고치거나 지울 수 없다 (404)", async () => {
    vi.mocked(db.getVisit).mockResolvedValue({ ...visit, shopId: "other" });
    expect((await visitRoute.PATCH(req("PATCH", { notes: "x" }), ctx({ id: "s1", visitId: "v1" }))).status).toBe(404);
    expect((await visitRoute.DELETE(req("DELETE"), ctx({ id: "s1", visitId: "v1" }))).status).toBe(404);
    expectNoWrites();
  });

  it("할 일 체크만 바꿀 수 있다", async () => {
    const res = await visitRoute.PATCH(req("PATCH", { todo: [{ id: "t1", text: "할 일", done: true }] }), ctx({ id: "s1", visitId: "v1" }));
    expect(res.status).toBe(200);
    expect(db.updateVisit).toHaveBeenCalledWith("v1", expect.objectContaining({ todo: [{ id: "t1", text: "할 일", done: true }], notes: undefined }));
  });

  it("지우기는 기록을 남긴다", async () => {
    const res = await visitRoute.DELETE(req("DELETE"), ctx({ id: "s1", visitId: "v1" }));
    expect(res.status).toBe(200);
    expect(db.deleteVisit).toHaveBeenCalledWith("v1");
    expect(audit.recordAdminAuditSafe).toHaveBeenCalledWith(expect.objectContaining({ action: "visit.delete", targetId: "v1" }));
  });
});

describe("월간 계획·리포트", () => {
  it("프리미엄이 아니면 403", async () => {
    for (const c of ALL_ROUTES.filter((r) => r.name.includes("monthly") || r.name.includes("plan") || r.name.includes("report"))) {
      const res = await c.handler(req(c.method, c.body), ctx({ ...c.params, id: "s2" }));
      expect(res.status).toBe(403);
    }
    expectNoWrites();
  });

  it("다른 가게의 방문 기록은 연결할 수 없다", async () => {
    vi.mocked(db.getVisit).mockResolvedValue({ ...visit, shopId: "other" });
    const res = await monthlyRoute.PATCH(req("PATCH", { visitId: "v1" }), ctx({ id: "s1", yearMonth: "2026-10" }));
    expect(res.status).toBe(404);
    expectNoWrites();
  });

  it("계획은 서버의 생성 기록에서 읽어 초안으로 저장한다", async () => {
    vi.mocked(db.getGeneration).mockResolvedValue({
      id: "g1",
      promptId: "P7",
      params: { mode: "plan", year: 2026, month: 10 },
      output: p7Output,
    } as never);
    const res = await planRoute.POST(req("POST", { generationId: "g1", visitId: "v1" }), ctx({ id: "s1", yearMonth: "2026-10" }));
    expect(res.status).toBe(200);
    expect(db.getGeneration).toHaveBeenCalledWith("s1", "g1");
    expect(db.upsertMonthly).toHaveBeenCalledWith(
      "s1",
      "2026-10",
      expect.objectContaining({ plan: p7Output, planStatus: "draft", planGenerationId: "g1", visitId: "v1" }),
      "m1",
    );
  });

  it("다른 달·다른 종류의 생성 기록은 저장하지 않는다", async () => {
    vi.mocked(db.getGeneration).mockResolvedValue({ id: "g1", promptId: "P7", params: { mode: "plan", year: 2026, month: 9 }, output: p7Output } as never);
    expect((await planRoute.POST(req("POST", { generationId: "g1" }), ctx({ id: "s1", yearMonth: "2026-10" }))).status).toBe(400);
    vi.mocked(db.getGeneration).mockResolvedValue(null);
    expect((await reportRoute.POST(req("POST", { generationId: "g1" }), ctx({ id: "s1", yearMonth: "2026-10" }))).status).toBe(404);
    expectNoWrites();
  });

  it("그 사이 계획을 다시 만들었으면 고친 글을 저장하지 않는다 (409)", async () => {
    vi.mocked(db.getMonthly).mockResolvedValue({ plan: p7Output, planGenerationId: "g-new" } as never);
    const c = ALL_ROUTES.find((r) => r.name === "PUT plan")!;
    const res = await c.handler(req("PUT", c.body), ctx(c.params));
    expect(res.status).toBe(409);
    expectNoWrites();
  });

  it("리포트는 '확인 완료' 전에 '보냄'으로 바꿀 수 없다", async () => {
    vi.mocked(db.getMonthly).mockResolvedValue({ report: p8Output, reportGenerationId: "g2", reportStatus: "draft" } as never);
    const body = { kakaoMessage: "안녕하세요", nextMonthSuggestions: [], status: "sent", baseGenerationId: "g2" };
    const res = await reportRoute.PUT(req("PUT", body), ctx({ id: "s1", yearMonth: "2026-10" }));
    expect(res.status).toBe(409);
    expectNoWrites();

    vi.mocked(db.getMonthly).mockResolvedValue({ report: p8Output, reportGenerationId: "g2", reportStatus: "confirmed" } as never);
    const ok = await reportRoute.PUT(req("PUT", body), ctx({ id: "s1", yearMonth: "2026-10" }));
    expect(ok.status).toBe(200);
    expect(db.upsertMonthly).toHaveBeenCalledWith("s1", "2026-10", expect.objectContaining({ reportStatus: "sent" }), "m1");
    expect(audit.recordAdminAuditSafe).toHaveBeenCalledWith(expect.objectContaining({ action: "monthly.report.sent" }));
  });

  it("주소의 연월이 틀리면 404", async () => {
    const res = await monthlyRoute.GET(req("GET"), ctx({ id: "s1", yearMonth: "2026-13" }));
    expect(res.status).toBe(404);
  });
});
