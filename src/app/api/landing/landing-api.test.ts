import { beforeEach, describe, expect, it, vi } from "vitest";
import { p9IssueKey } from "@/lib/db/contentKeys";
import type { Generation, SessionUser, Shop } from "@/lib/types";
import { fullSlots, makeLanding, makeShop } from "@/lib/templates/testFixtures";

/**
 * /api/landing/* 테스트 (에뮬레이터 없이 저장소·로그인을 가짜로 바꿈).
 * 핵심: 로그인한 사람이 그 가게를 고칠 수 있을 때만 저장한다 (테넌트 분리).
 */
vi.mock("@/lib/firebase/admin", () => ({ db: {}, auth: {}, bucket: {}, adminApp: {} }));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/db/shops", () => ({ getShop: vi.fn(), getShopByOwnerUid: vi.fn() }));
vi.mock("@/lib/revalidate", () => ({ revalidateShopPages: vi.fn() }));
vi.mock("@/lib/db", () => ({
  getGeneration: vi.fn(),
  listGenerations: vi.fn(async () => []),
  getLandingContent: vi.fn(),
  getSubscription: vi.fn(),
  setLandingSlots: vi.fn(),
  removeLandingSlot: vi.fn(),
  setLandingP9: vi.fn(),
  updateShop: vi.fn(async (id: string, patch: Partial<Shop>) => ({ ...makeShop({ id }), ...patch })),
  getShopBySlug: vi.fn(),
}));

const session = await import("@/lib/auth/session");
const shops = await import("@/lib/db/shops");
const db = await import("@/lib/db");
const template = await import("./template/route");
const colors = await import("./colors/route");
const adopt = await import("./adopt/route");
const slot = await import("./slot/route");
const publish = await import("./publish/route");
const unpublish = await import("./unpublish/route");

const owner: SessionUser = { uid: "owner-1", role: "owner", name: "", email: "", phone: "", createdAt: "" };
const otherOwner: SessionUser = { ...owner, uid: "owner-2" };
const manager: SessionUser = { ...owner, uid: "m1", role: "manager" };

const NOW = new Date();
const minutesAgo = (m: number) => new Date(NOW.getTime() - m * 60_000).toISOString();

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`http://localhost:3000${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost:3000", host: "localhost:3000", ...headers },
    body: JSON.stringify(body),
  });
}

function login(user: SessionUser | null) {
  vi.mocked(session.getSessionUser).mockResolvedValue(user);
}

function useShop(shop: Shop) {
  vi.mocked(shops.getShop).mockImplementation(async (id: string) => (id === shop.id ? shop : null));
}

const p1Generation: Generation = {
  id: "gen-p1",
  promptId: "P1",
  promptVersion: "v",
  schemaVersion: "1",
  params: {},
  output: { slots: [{ slotId: "hero.headline", candidates: ["망원동의 조용한 쉼", "원장이 직접 챙겨요"] }], missingInfo: [] },
  sourceHash: "",
  triggeredBy: "owner",
  triggeredByUid: "owner-1",
  warnings: [],
  aiUsageIds: [],
  createdAt: minutesAgo(5),
};

beforeEach(() => {
  vi.clearAllMocks();
  useShop(makeShop({ id: "s1", ownerUid: "owner-1", plan: "lite", slug: "test-skin" }));
});

describe("권한 (모든 /api/landing/*)", () => {
  it("로그인하지 않으면 401, 저장하지 않음", async () => {
    login(null);
    const res = await template.POST(post("/api/landing/template", { shopId: "s1", templateId: "warm" }));
    expect(res.status).toBe(401);
    expect(db.updateShop).not.toHaveBeenCalled();
  });

  it("다른 원장님의 가게는 403 (템플릿·색·문구·공개·비공개 모두)", async () => {
    login(otherOwner);
    const calls = [
      template.POST(post("/api/landing/template", { shopId: "s1", templateId: "warm" })),
      colors.POST(post("/api/landing/colors", { shopId: "s1", brandColors: null })),
      adopt.POST(post("/api/landing/adopt", { shopId: "s1", generationId: "gen-p1", picks: [{ slotId: "hero.headline", text: "망원동의 조용한 쉼" }] })),
      slot.POST(post("/api/landing/slot", { shopId: "s1", slotId: "closing.line", text: "안녕" })),
      publish.POST(post("/api/landing/publish", { shopId: "s1", checkGenerationId: "g9" })),
      unpublish.POST(post("/api/landing/unpublish", { shopId: "s1" })),
    ];
    for (const res of await Promise.all(calls)) {
      expect(res.status).toBe(403);
      expect((await res.json()).code).toBe("forbidden");
    }
    expect(db.updateShop).not.toHaveBeenCalled();
    expect(db.setLandingSlots).not.toHaveBeenCalled();
    expect(db.setLandingP9).not.toHaveBeenCalled();
    expect(db.getGeneration).not.toHaveBeenCalled();
  });

  it("없는 가게는 404", async () => {
    login(owner);
    const res = await unpublish.POST(post("/api/landing/unpublish", { shopId: "nope" }));
    expect(res.status).toBe(404);
  });

  it("매니저는 프리미엄 가게만 고칠 수 있다", async () => {
    login(manager);
    const lite = await template.POST(post("/api/landing/template", { shopId: "s1", templateId: "warm" }));
    expect(lite.status).toBe(403);
    expect((await lite.json()).code).toBe("plan_not_allowed");

    useShop(makeShop({ id: "s1", ownerUid: "owner-1", plan: "premium" }));
    const premium = await template.POST(post("/api/landing/template", { shopId: "s1", templateId: "warm" }));
    expect(premium.status).toBe(200);
    expect(db.updateShop).toHaveBeenCalledWith("s1", { templateId: "warm" });
  });

  it("다른 사이트에서 온 요청은 403, JSON 이 아니면 415", async () => {
    login(owner);
    const cross = await unpublish.POST(post("/api/landing/unpublish", { shopId: "s1" }, { origin: "https://evil.example" }));
    expect(cross.status).toBe(403);
    const form = await unpublish.POST(post("/api/landing/unpublish", { shopId: "s1" }, { "content-type": "text/plain" }));
    expect(form.status).toBe(415);
    expect(db.updateShop).not.toHaveBeenCalled();
  });
});

describe("입력 검사", () => {
  beforeEach(() => login(owner));

  it("모르는 템플릿, 잘못된 색, 이상한 shopId 는 400", async () => {
    expect((await template.POST(post("/api/landing/template", { shopId: "s1", templateId: "basic" }))).status).toBe(400);
    expect((await colors.POST(post("/api/landing/colors", { shopId: "s1", brandColors: { primary: "red", accent: "#FFFFFF" } }))).status).toBe(400);
    expect((await template.POST(post("/api/landing/template", { shopId: "../s1", templateId: "warm" }))).status).toBe(400);
    expect(db.updateShop).not.toHaveBeenCalled();
  });

  it("색은 대문자로 저장", async () => {
    const res = await colors.POST(post("/api/landing/colors", { shopId: "s1", brandColors: { primary: "#aabbcc", accent: "#112233" } }));
    expect(res.status).toBe(200);
    expect(db.updateShop).toHaveBeenCalledWith("s1", { brandColors: { primary: "#AABBCC", accent: "#112233" } });
  });
});

describe("AI 후보 고르기 (/api/landing/adopt)", () => {
  beforeEach(() => {
    login(owner);
    vi.mocked(db.getGeneration).mockImplementation(async (shopId: string, id: string) => (shopId === "s1" && id === "gen-p1" ? p1Generation : null));
  });

  it("그 생성 기록에 있는 후보면 source ai 로 저장한다", async () => {
    const res = await adopt.POST(post("/api/landing/adopt", { shopId: "s1", generationId: "gen-p1", picks: [{ slotId: "hero.headline", text: "원장이 직접 챙겨요" }] }));
    expect(res.status).toBe(200);
    expect(db.getGeneration).toHaveBeenCalledWith("s1", "gen-p1");
    expect(db.setLandingSlots).toHaveBeenCalledWith(
      "s1",
      { "hero.headline": { text: "원장이 직접 챙겨요", source: "ai", generationId: "gen-p1" } },
      { templateId: "calm" },
    );
  });

  it("후보에 없는 문구(화면이 바꿔 보낸 글)는 400", async () => {
    const res = await adopt.POST(post("/api/landing/adopt", { shopId: "s1", generationId: "gen-p1", picks: [{ slotId: "hero.headline", text: "업계 최저가 관리실" }] }));
    expect(res.status).toBe(400);
    expect(db.setLandingSlots).not.toHaveBeenCalled();
  });

  it("없는 생성 기록은 404 (다른 가게의 기록 id 를 넣어도 이 가게에서만 찾음)", async () => {
    const res = await adopt.POST(post("/api/landing/adopt", { shopId: "s1", generationId: "other-shop-gen", picks: [{ slotId: "hero.headline", text: "x" }] }));
    expect(res.status).toBe(404);
  });

  it("이 페이지에 없는 칸은 400", async () => {
    const res = await adopt.POST(post("/api/landing/adopt", { shopId: "s1", generationId: "gen-p1", picks: [{ slotId: "menu.nope.intro", text: "x" }] }));
    expect(res.status).toBe(400);
  });
});

describe("직접 고치기 (/api/landing/slot)", () => {
  beforeEach(() => login(owner));

  it("제어 문자를 지우고 source owner 로 저장", async () => {
    const res = await slot.POST(post("/api/landing/slot", { shopId: "s1", slotId: "closing.line", text: " 편히\n쉬다\u0007 가세요 " }));
    expect(res.status).toBe(200);
    expect(db.setLandingSlots).toHaveBeenCalledWith(
      "s1",
      { "closing.line": { text: "편히 쉬다 가세요", source: "owner", generationId: null } },
      { templateId: "calm" },
    );
  });

  it("칸 글자 수를 넘으면 400", async () => {
    const res = await slot.POST(post("/api/landing/slot", { shopId: "s1", slotId: "hero.ctaLabel", text: "열 글자가 넘는 아주 긴 버튼 글" }));
    expect(res.status).toBe(400);
    expect(db.setLandingSlots).not.toHaveBeenCalled();
  });

  it("빈 글이면 칸을 비운다", async () => {
    const res = await slot.POST(post("/api/landing/slot", { shopId: "s1", slotId: "closing.line", text: "   " }));
    expect(res.status).toBe(200);
    expect(db.removeLandingSlot).toHaveBeenCalledWith("s1", "closing.line");
  });
});

describe("공개하기 (/api/landing/publish)", () => {
  const slots = Object.fromEntries(Object.entries(fullSlots()).map(([k, v]) => [k, { ...v, updatedAt: minutesAgo(10) }]));
  const landing = makeLanding(slots);
  const issue = { path: "faq1.answer", issueType: "unsupportedFact", severity: "block", quote: "원하시는 관리만", reason: "근거", suggestion: "" };

  function p9Generation(issues: unknown[] = []): Generation {
    return {
      ...p1Generation,
      id: "g9",
      promptId: "P9",
      params: { surface: "landing", copyPaths: Object.keys(slots) },
      output: { verdict: issues.length ? "block" : "pass", issues },
      createdAt: minutesAgo(1),
    };
  }

  beforeEach(() => {
    login(owner);
    vi.mocked(db.getLandingContent).mockResolvedValue(landing);
    vi.mocked(db.getSubscription).mockResolvedValue({ status: "manual", currentPeriodEnd: null } as never);
  });

  it("검사를 통과하면 검사 결과를 기록하고 공개", async () => {
    vi.mocked(db.getGeneration).mockResolvedValue(p9Generation());
    const res = await publish.POST(post("/api/landing/publish", { shopId: "s1", checkGenerationId: "g9" }));
    expect(res.status).toBe(200);
    expect(db.setLandingP9).toHaveBeenCalledWith("s1", expect.objectContaining({ status: "pass", generationId: "g9" }));
    expect(db.updateShop).toHaveBeenCalledWith("s1", expect.objectContaining({ status: "published" }));
  });

  it("구독을 쓸 수 없으면 409 (공개하지 않음)", async () => {
    vi.mocked(db.getSubscription).mockResolvedValue(null);
    vi.mocked(db.getGeneration).mockResolvedValue(p9Generation());
    const res = await publish.POST(post("/api/landing/publish", { shopId: "s1", checkGenerationId: "g9" }));
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ reason: "not_ready" });
    expect(db.updateShop).not.toHaveBeenCalled();
  });

  it("확인하지 않은 block 이슈가 있으면 409, '사실이에요'를 보내면 기록하고 공개", async () => {
    vi.mocked(db.getGeneration).mockResolvedValue(p9Generation([issue]));
    const blocked = await publish.POST(post("/api/landing/publish", { shopId: "s1", checkGenerationId: "g9" }));
    expect(blocked.status).toBe(409);
    expect(await blocked.json()).toMatchObject({ reason: "blocked" });
    expect(db.updateShop).not.toHaveBeenCalled();

    const key = p9IssueKey(issue.path, issue.quote);
    const ok = await publish.POST(post("/api/landing/publish", { shopId: "s1", checkGenerationId: "g9", confirmIssueKeys: [key] }));
    expect(ok.status).toBe(200);
    expect(db.setLandingP9).toHaveBeenCalledWith("s1", expect.objectContaining({ confirmedIssueKeys: [key], status: "block" }));
  });

  it("검사 뒤에 문구를 고쳤으면 409 stale", async () => {
    vi.mocked(db.getGeneration).mockResolvedValue({ ...p9Generation(), createdAt: minutesAgo(20) });
    const res = await publish.POST(post("/api/landing/publish", { shopId: "s1", checkGenerationId: "g9" }));
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ reason: "stale" });
  });

  it("비공개로 바꾸기", async () => {
    const res = await unpublish.POST(post("/api/landing/unpublish", { shopId: "s1" }));
    expect(res.status).toBe(200);
    expect(db.updateShop).toHaveBeenCalledWith("s1", { status: "draft" });
  });
});
