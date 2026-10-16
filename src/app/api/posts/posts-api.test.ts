import { beforeEach, describe, expect, it, vi } from "vitest";
import { postSchema, shopSchema, type Post, type SessionUser, type Shop } from "@/lib/types";

/**
 * /api/posts 단위 테스트 — 특히 가게 사이 격리(다른 원장님의 글에 닿지 않는지).
 * 권한 확인(guards)은 진짜 코드를 쓰고, 로그인·Firestore 만 가짜로 바꾼다.
 */
vi.mock("@/lib/auth/session", () => ({ getSessionUser: vi.fn() }));
vi.mock("@/lib/db/shops", () => ({ getShop: vi.fn(), getShopByOwnerUid: vi.fn() }));
vi.mock("@/lib/db", () => ({
  createPost: vi.fn(),
  listPosts: vi.fn(),
  getPost: vi.fn(),
  updatePost: vi.fn(),
  deletePost: vi.fn(),
  getGeneration: vi.fn(),
  getSubscription: vi.fn(),
}));

const session = await import("@/lib/auth/session");
const shops = await import("@/lib/db/shops");
const db = await import("@/lib/db");
const listRoute = await import("./route");
const itemRoute = await import("./[postId]/route");

const NOW = "2026-10-16T00:00:00.000Z";
const ownerA: SessionUser = { uid: "modE-ownerA", role: "owner", name: "가", email: "a@example.com", phone: "", createdAt: NOW };
const ownerB: SessionUser = { ...ownerA, uid: "modE-ownerB", email: "b@example.com" };
const manager: SessionUser = { ...ownerA, uid: "modE-manager", role: "manager", email: "m@example.com" };

function makeShop(id: string, ownerUid: string, plan: Shop["plan"]): Shop {
  return shopSchema.parse({
    id,
    ownerUid,
    plan,
    name: `${id} 가게`,
    region: { neighborhood: "성수동", station: "성수역" },
    booking: { channel: "naverBooking", url: "https://example.com" },
    menus: [{ id: "m1", name: "수분 관리", description: "수분을 채워요" }],
    events: [{ id: "e1", title: "가을 이벤트", benefitText: "첫 방문 20% 할인", conditions: "1인 1회", startDate: "2026-10-01", endDate: "2026-11-30" }],
    photos: [{ id: "p1", kind: "interior", storagePath: "shops/x/photos/p1.jpg", url: "https://example.com/p1.jpg" }],
    ownerMemo: "원장님 비밀 메모",
    managerMemo: "매니저 비밀 메모",
    createdAt: NOW,
    updatedAt: NOW,
  });
}

const shopA = makeShop("modE-shopA", ownerA.uid, "standard");
const shopLite = makeShop("modE-shopLite", ownerA.uid, "lite");
const shopPremium = makeShop("modE-shopPremium", ownerB.uid, "premium");
const allShops = [shopA, shopLite, shopPremium];

const activeSub = { status: "active", currentPeriodEnd: null };

function instagramPost(id: string, extra: Partial<Post> = {}): Post {
  return postSchema.parse({
    id,
    kind: "instagram",
    title: "초안",
    createdByUid: ownerA.uid,
    triggeredBy: "owner",
    createdAt: NOW,
    updatedAt: NOW,
    content: { topic: "eventPromo", eventId: "e1", hook: "첫 줄", body: "본문", bookingGuide: "예약 안내", hashtags: ["성수피부관리"] },
    ...extra,
  });
}

const instagramContent = {
  topic: "eventPromo",
  eventId: "e1",
  hook: "가을 피부, 요즘 어떠세요?",
  body: "건조한 계절이에요.\n천천히 쉬어 가세요.",
  bookingGuide: "예약은 프로필 링크에서 하실 수 있어요.",
  hashtags: ["#성수피부관리"],
  imageText: ["가을 수분 관리"],
  chosenImageText: "가을 수분 관리",
  photoSuggestions: [
    { photoId: "p1", description: "실내" },
    { photoId: "other-shop-photo", description: "다른 가게 사진 id" },
  ],
};

const SAME_ORIGIN = { origin: "http://localhost:3000", host: "localhost:3000" };

function jsonRequest(url: string, method: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`http://localhost:3000${url}`, {
    method,
    headers: { "content-type": "application/json", ...SAME_ORIGIN, ...headers },
    body: JSON.stringify(body),
  });
}
function params(postId: string) {
  return { params: Promise.resolve({ postId }) } as RouteContext<"/api/posts/[postId]">;
}

beforeEach(() => {
  vi.mocked(session.getSessionUser).mockReset().mockResolvedValue(ownerA);
  vi.mocked(shops.getShop)
    .mockReset()
    .mockImplementation(async (id: string) => allShops.find((s) => s.id === id) ?? null);
  for (const fn of Object.values(db)) vi.mocked(fn as (...args: unknown[]) => unknown).mockReset();
  vi.mocked(db.getSubscription).mockResolvedValue(activeSub as never);
  vi.mocked(db.listPosts).mockResolvedValue([instagramPost("post1")]);
  vi.mocked(db.createPost).mockImplementation(async (_shopId, input) =>
    postSchema.parse({ ...input, id: "new1", createdAt: NOW, updatedAt: NOW }),
  );
  vi.mocked(db.getPost).mockImplementation(async (shopId: string, postId: string) =>
    shopId === shopA.id && postId === "post1" ? instagramPost("post1") : null,
  );
  vi.mocked(db.updatePost).mockImplementation(async (_shopId, postId, patch) =>
    postSchema.parse({ ...instagramPost(postId), ...patch, kind: "instagram" }),
  );
});

describe("GET /api/posts", () => {
  it("내 가게 글 목록 (만든 사람 uid·가게 메모는 내보내지 않음)", async () => {
    const res = await listRoute.GET(new Request(`http://localhost:3000/api/posts?shopId=${shopA.id}&kind=instagram`));
    expect(res.status).toBe(200);
    expect(db.listPosts).toHaveBeenCalledWith(shopA.id, { kind: "instagram", limit: 30 });
    const text = await res.text();
    expect(text).not.toContain("createdByUid");
    expect(text).not.toContain("비밀 메모");
    const body = JSON.parse(text);
    // 캡션은 지금 가게 데이터로 다시 조립된다
    expect(body.posts[0].content.caption).toContain("첫 방문 20% 할인");
  });

  it("다른 원장님의 가게면 403, 목록을 읽지도 않는다", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(ownerB);
    const res = await listRoute.GET(new Request(`http://localhost:3000/api/posts?shopId=${shopA.id}`));
    expect(res.status).toBe(403);
    expect(db.listPosts).not.toHaveBeenCalled();
  });

  it("로그인 안 했으면 401", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(null);
    const res = await listRoute.GET(new Request(`http://localhost:3000/api/posts?shopId=${shopA.id}`));
    expect(res.status).toBe(401);
  });

  it("매니저는 어느 가게든 볼 수 있다", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(manager);
    const res = await listRoute.GET(new Request(`http://localhost:3000/api/posts?shopId=${shopA.id}`));
    expect(res.status).toBe(200);
  });

  it("이상한 shopId(경로 글자)는 400", async () => {
    const res = await listRoute.GET(new Request(`http://localhost:3000/api/posts?shopId=${encodeURIComponent("a/posts/b")}`));
    expect(res.status).toBe(400);
    expect(shops.getShop).not.toHaveBeenCalled();
  });
});

describe("POST /api/posts", () => {
  it("저장: 로그인한 사람·서버가 조립한 캡션으로 내 가게에 저장한다", async () => {
    const res = await listRoute.POST(jsonRequest("/api/posts", "POST", { shopId: shopA.id, kind: "instagram", content: instagramContent }));
    expect(res.status).toBe(200);
    const [shopId, input] = vi.mocked(db.createPost).mock.calls[0];
    expect(shopId).toBe(shopA.id);
    expect(input).toMatchObject({ kind: "instagram", status: "draft", createdByUid: ownerA.uid, triggeredBy: "owner", generationId: null });
    const content = (input as { content: { caption: string; hashtags: string[]; photoSuggestions: Array<{ photoId: string }> } }).content;
    expect(content.caption).toContain("혜택: 첫 방문 20% 할인");
    expect(content.hashtags).toEqual(["성수피부관리"]);
    // 이 가게에 없는 사진 id 는 지운다
    expect(content.photoSuggestions.map((p) => p.photoId)).toEqual(["p1", ""]);
  });

  it("다른 원장님 가게에는 저장할 수 없다 (403)", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(ownerB);
    const res = await listRoute.POST(jsonRequest("/api/posts", "POST", { shopId: shopA.id, kind: "instagram", content: instagramContent }));
    expect(res.status).toBe(403);
    expect(db.createPost).not.toHaveBeenCalled();
  });

  it("요금제에 없는 글(라이트의 인스타그램)은 서버가 막는다", async () => {
    const res = await listRoute.POST(jsonRequest("/api/posts", "POST", { shopId: shopLite.id, kind: "instagram", content: instagramContent }));
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe("plan_not_allowed");
    expect(db.createPost).not.toHaveBeenCalled();
  });

  it("라이트도 플레이스 소개글은 저장할 수 있다", async () => {
    const res = await listRoute.POST(
      jsonRequest("/api/posts", "POST", { shopId: shopLite.id, kind: "placeIntro", content: { introText: "소개", placeKeywords: ["성수 피부관리"] } }),
    );
    expect(res.status).toBe(200);
    expect(vi.mocked(db.createPost).mock.calls[0][1]).toMatchObject({ content: { placeKeywords: ["성수피부관리"] } });
  });

  it("결제 전·구독이 끝난 원장님은 저장할 수 없다", async () => {
    vi.mocked(db.getSubscription).mockResolvedValue(null);
    const res = await listRoute.POST(jsonRequest("/api/posts", "POST", { shopId: shopA.id, kind: "instagram", content: instagramContent }));
    expect(res.status).toBe(403);
    expect(db.createPost).not.toHaveBeenCalled();
  });

  it("매니저는 프리미엄 가게만 대신 저장하고, 기록은 manager 로 남는다", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(manager);
    const lite = await listRoute.POST(jsonRequest("/api/posts", "POST", { shopId: shopA.id, kind: "instagram", content: instagramContent }));
    expect(lite.status).toBe(403);
    const premium = await listRoute.POST(jsonRequest("/api/posts", "POST", { shopId: shopPremium.id, kind: "instagram", content: instagramContent }));
    expect(premium.status).toBe(200);
    expect(vi.mocked(db.createPost).mock.calls[0]).toMatchObject([shopPremium.id, { triggeredBy: "manager", createdByUid: manager.uid }]);
  });

  it("화면이 만든 캡션·요금제 같은 값은 받지 않는다 (400)", async () => {
    const withCaption = await listRoute.POST(
      jsonRequest("/api/posts", "POST", { shopId: shopA.id, kind: "instagram", content: { ...instagramContent, caption: "100% 무료" } }),
    );
    expect(withCaption.status).toBe(400);
    const withPlan = await listRoute.POST(jsonRequest("/api/posts", "POST", { shopId: shopA.id, kind: "instagram", plan: "premium", content: instagramContent }));
    expect(withPlan.status).toBe(400);
    expect(db.createPost).not.toHaveBeenCalled();
  });

  it("가게에 없는 이벤트면 400", async () => {
    const res = await listRoute.POST(
      jsonRequest("/api/posts", "POST", { shopId: shopA.id, kind: "instagram", content: { ...instagramContent, eventId: "e999" } }),
    );
    expect(res.status).toBe(400);
  });

  it("다른 종류의 생성 기록 id 는 받지 않는다", async () => {
    vi.mocked(db.getGeneration).mockResolvedValue({ id: "g1", promptId: "P1" } as never);
    const res = await listRoute.POST(
      jsonRequest("/api/posts", "POST", { shopId: shopA.id, kind: "instagram", generationId: "g1", content: instagramContent }),
    );
    expect(res.status).toBe(400);
    expect(db.getGeneration).toHaveBeenCalledWith(shopA.id, "g1");
  });

  it("리뷰 원문의 전화번호는 지우고, 감정 분류는 생성 기록을 따른다", async () => {
    vi.mocked(db.getGeneration).mockResolvedValue({ id: "g2", promptId: "P10", output: { sentiment: "negative" } } as never);
    const res = await listRoute.POST(
      jsonRequest("/api/posts", "POST", {
        shopId: shopA.id,
        kind: "reviewReply",
        generationId: "g2",
        content: { reviewText: "관리가 아쉬웠어요. 010-1234-5678 로 연락 주세요", sentiment: "positive", candidates: ["죄송합니다"] },
      }),
    );
    expect(res.status).toBe(200);
    const content = (vi.mocked(db.createPost).mock.calls[0][1] as { content: { reviewText: string; sentiment: string } }).content;
    expect(content.reviewText).not.toContain("010-1234-5678");
    expect(content.sentiment).toBe("negative");
  });

  it("다른 사이트에서 온 요청은 권한 확인 전에 거절", async () => {
    const res = await listRoute.POST(
      jsonRequest("/api/posts", "POST", { shopId: shopA.id, kind: "instagram", content: instagramContent }, { origin: "https://evil.example" }),
    );
    expect(res.status).toBe(403);
    expect(shops.getShop).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/posts/[postId]", () => {
  it("내 글을 고친다", async () => {
    const res = await itemRoute.PATCH(jsonRequest("/api/posts/post1", "PATCH", { shopId: shopA.id, content: instagramContent }), params("post1"));
    expect(res.status).toBe(200);
    expect(db.updatePost).toHaveBeenCalledWith(shopA.id, "post1", expect.objectContaining({ content: expect.any(Object) }));
  });

  it("다른 원장님은 403 — 글을 찾지도 않는다", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(ownerB);
    const res = await itemRoute.PATCH(jsonRequest("/api/posts/post1", "PATCH", { shopId: shopA.id, status: "posted" }), params("post1"));
    expect(res.status).toBe(403);
    expect(db.getPost).not.toHaveBeenCalled();
    expect(db.updatePost).not.toHaveBeenCalled();
  });

  it("내 가게 id 에 남의 글 id 를 넣으면 내 가게 안에서만 찾으므로 404", async () => {
    const res = await itemRoute.PATCH(jsonRequest("/api/posts/postOfB", "PATCH", { shopId: shopA.id, status: "posted" }), params("postOfB"));
    expect(res.status).toBe(404);
    expect(db.getPost).toHaveBeenCalledWith(shopA.id, "postOfB");
    expect(db.updatePost).not.toHaveBeenCalled();
  });

  it("올렸어요로 바꾸면 서버가 게시 시각을 적는다", async () => {
    const res = await itemRoute.PATCH(jsonRequest("/api/posts/post1", "PATCH", { shopId: shopA.id, status: "posted" }), params("post1"));
    expect(res.status).toBe(200);
    const patch = vi.mocked(db.updatePost).mock.calls[0][2];
    expect(patch.status).toBe("posted");
    expect(typeof patch.postedAt).toBe("string");
  });

  it("불만 리뷰 답글은 읽었다는 확인 없이 올릴 수 없다", async () => {
    vi.mocked(db.getPost).mockResolvedValue(
      postSchema.parse({
        id: "r1",
        kind: "reviewReply",
        triggeredBy: "owner",
        createdAt: NOW,
        updatedAt: NOW,
        content: { reviewText: "별로였어요", sentiment: "negative", candidates: ["죄송합니다"], chosenText: "죄송합니다" },
      }),
    );
    const res = await itemRoute.PATCH(jsonRequest("/api/posts/r1", "PATCH", { shopId: shopA.id, status: "posted" }), params("r1"));
    expect(res.status).toBe(400);
    expect(db.updatePost).not.toHaveBeenCalled();
  });
});

describe("DELETE /api/posts/[postId]", () => {
  function del(postId: string, shopId: string, headers: Record<string, string> = SAME_ORIGIN) {
    return itemRoute.DELETE(new Request(`http://localhost:3000/api/posts/${postId}?shopId=${shopId}`, { method: "DELETE", headers }), params(postId));
  }

  it("내 글을 지운다", async () => {
    const res = await del("post1", shopA.id);
    expect(res.status).toBe(200);
    expect(db.deletePost).toHaveBeenCalledWith(shopA.id, "post1");
  });

  it("다른 원장님은 지울 수 없다", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(ownerB);
    const res = await del("post1", shopA.id);
    expect(res.status).toBe(403);
    expect(db.deletePost).not.toHaveBeenCalled();
  });

  it("다른 사이트에서 온 지우기 요청은 거절 (CSRF)", async () => {
    const res = await del("post1", shopA.id, { origin: "https://evil.example", host: "localhost:3000" });
    expect(res.status).toBe(403);
    expect(db.deletePost).not.toHaveBeenCalled();
  });

  it("없는 글이면 404", async () => {
    const res = await del("nope", shopA.id);
    expect(res.status).toBe(404);
    expect(db.deletePost).not.toHaveBeenCalled();
  });
});
