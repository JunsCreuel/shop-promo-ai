import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { SessionUser } from "@/lib/types";

/**
 * 통합 테스트 (Firebase 에뮬레이터 + mock AI). 라우트 함수를 직접 부른다.
 *
 * 실행 (에뮬레이터와 seed 가 켜져 있을 때):
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIREBASE_PROJECT_ID=demo-shop-promo \
 *     npx vitest run src/app/api/ai/landing/route.integration.test.ts
 * 에뮬레이터 주소가 없거나(npm test), demo- 프로젝트가 아니거나, 실제 AI 키가 있으면 건너뛴다.
 *
 * - seed 원장님(owner@example.com)이 자기 가게의 랜딩 문구를 만들면: generations 문서 + aiUsage 문서가 생기고 남은 횟수가 1 줄어든다.
 *   (테스트가 만든 기록은 끝에서 지운다. seed 문서 자체는 바꾸지 않는다)
 * - owner2 가 owner 의 가게로 부르면 403 이고 아무 기록도 남지 않는다.
 */

const host = process.env.FIRESTORE_EMULATOR_HOST ?? "";
const enabled =
  /^(127\.0\.0\.1|localhost):\d+$/.test(host) &&
  (process.env.FIREBASE_PROJECT_ID ?? "").startsWith("demo-") &&
  !process.env.ANTHROPIC_API_KEY;

// 로그인 쿠키 대신 세션 사용자를 직접 넣는다
vi.mock("@/lib/auth/session", () => ({ getSessionUser: vi.fn() }));

const SEED_SHOP = "example-shop";

describe.skipIf(!enabled)("POST /api/ai/landing (에뮬레이터)", async () => {
  const session = await import("@/lib/auth/session");
  const { POST } = await import("./route");
  const { GET } = await import("../quota/route");
  const dbRepo = await import("@/lib/db");
  const { db } = await import("@/lib/firebase/admin");
  const { kstMonthRange, kstYearMonth } = await import("@/lib/utils/time");

  let owner: SessionUser;
  let owner2: SessionUser;
  const createdGenerations: string[] = [];
  const startedAt = new Date().toISOString();

  const post = (shopId: string) =>
    POST(
      new Request("http://localhost:3000/api/ai/landing", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
        body: JSON.stringify({ shopId }),
      }),
    );
  const quota = async (shopId: string) => {
    const res = await GET(new Request(`http://localhost:3000/api/ai/quota?shopId=${shopId}`));
    const body = await res.json();
    return body.data.owner.find((i: { feature: string }) => i.feature === "P1") as { remaining: number; used: number };
  };

  beforeAll(async () => {
    const o = await dbRepo.getUser("seed-owner");
    const o2 = await dbRepo.getUser("seed-owner2");
    if (!o || !o2) throw new Error("seed 데이터가 없어요 (npm run seed)");
    owner = o;
    owner2 = o2;
  });

  afterAll(async () => {
    // 이 테스트가 만든 기록만 지운다 (generations, aiUsage, 속도 제한 기록)
    for (const id of createdGenerations) await db.collection("shops").doc(SEED_SHOP).collection("generations").doc(id).delete();
    const usage = await db.collection("aiUsage").where("shopId", "==", SEED_SHOP).where("createdAt", ">=", startedAt).get();
    for (const doc of usage.docs) await doc.ref.delete();
  });

  it("seed 원장님: 생성 기록·aiUsage 가 남고 남은 횟수가 1 줄어든다", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(owner);
    const before = await quota(SEED_SHOP);
    if (before.remaining === 0) {
      console.warn("[integration] 이번 달 P1 횟수가 이미 없어 건너뜀");
      return;
    }
    const res = await post(SEED_SHOP);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body).toMatchObject({ ok: true, mode: "mock" });
    expect(body.data.slots.length).toBeGreaterThan(10);
    createdGenerations.push(body.generationId);

    const generation = await dbRepo.getGeneration(SEED_SHOP, body.generationId);
    expect(generation).toMatchObject({ promptId: "P1", promptVersion: "P0.v1+P1.v1", schemaVersion: "P1.s1", triggeredBy: "owner", triggeredByUid: "seed-owner" });
    expect(generation!.sourceHash).toMatch(/^[0-9a-f]{64}$/);
    expect(generation!.aiUsageIds.length).toBeGreaterThan(0);

    const { start, end } = kstMonthRange(kstYearMonth());
    const usage = (await dbRepo.listAiUsage({ shopId: SEED_SHOP, start, end })).filter((u) => generation!.aiUsageIds.includes(u.id));
    expect(usage[0]).toMatchObject({ promptId: "P1", model: "mock", saved: true, countedToQuota: true, triggeredBy: "owner", plan: "lite" });

    const after = await quota(SEED_SHOP);
    expect(after.used).toBe(before.used + 1);
    expect(after.remaining).toBe(before.remaining - 1);
    expect(body.remaining).toMatchObject({ remaining: after.remaining });
  });

  it("owner2 가 owner 의 가게로 부르면 403, 기록 없음", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(owner2);
    const { start, end } = kstMonthRange(kstYearMonth());
    const countBefore = (await dbRepo.listAiUsage({ shopId: SEED_SHOP, start, end })).length;
    const res = await post(SEED_SHOP);
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ ok: false, reason: "forbidden", remaining: null });
    const quotaRes = await GET(new Request(`http://localhost:3000/api/ai/quota?shopId=${SEED_SHOP}`));
    expect(quotaRes.status).toBe(403);
    expect((await dbRepo.listAiUsage({ shopId: SEED_SHOP, start, end })).length).toBe(countBefore);
  });

  it("로그인하지 않으면 401", async () => {
    vi.mocked(session.getSessionUser).mockResolvedValue(null);
    const res = await post(SEED_SHOP);
    expect(res.status).toBe(401);
  });
});
