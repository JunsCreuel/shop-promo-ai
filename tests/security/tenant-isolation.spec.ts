import fs from "node:fs";
import path from "node:path";
import { expect, request as playwrightRequest, test, type APIRequestContext } from "@playwright/test";
import { emulatorSignIn, originHeader } from "./helpers";

/**
 * 가게 격리(tenant isolation) 테스트.
 *
 * src/app/api/**\/route.ts 를 모두 찾아서, 각 API 를
 *  1) 로그인 없이 부르면 401 이어야 하고
 *  2) owner2(가게: empty-shop)로 로그인해서 owner 의 가게(example-shop)·owner3 의 가게(premium-shop) id 로 부르면
 *     401/403/404 여야 한다 — 절대 2xx 가 나오면 안 된다.
 * 입력 검사를 먼저 해서 400/415 가 나오는 것은 "정보가 새지 않음"으로 보고 통과시키되 표시(annotation)를 남긴다.
 * 501(준비 중)은 건너뛴(skip) 것으로 표시한다.
 *
 * /api/auth/* 는 가게가 아니라 "로그인한 본인" 계정만 다루므로 2) 에서 뺀다
 * (로그아웃·모든 기기 로그아웃을 부르면 다른 테스트가 쓰는 owner2 세션이 끊기기 때문). 1) 은 한다.
 */

const API_ROOT = path.join(process.cwd(), "src/app/api");
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
type Method = (typeof METHODS)[number];

const VICTIM_SHOPS = ["example-shop", "premium-shop"];

interface RouteCase {
  file: string;
  /** 예: /api/admin/shops/[id]/visits */
  pattern: string;
  method: Method;
}

function findRoutes(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...findRoutes(full));
    else if (entry.name === "route.ts") out.push(full);
  }
  return out;
}

function discoverCases(): RouteCase[] {
  const cases: RouteCase[] = [];
  for (const file of findRoutes(API_ROOT).sort()) {
    const source = fs.readFileSync(file, "utf8");
    const rel = path.relative(path.join(process.cwd(), "src/app"), path.dirname(file)).split(path.sep);
    const pattern = "/" + rel.filter((seg) => !/^\(.*\)$/.test(seg)).join("/");
    for (const method of METHODS) {
      const exported = new RegExp(`export\\s+(async\\s+)?function\\s+${method}\\b|export\\s+const\\s+${method}\\b|export\\s*\\{[^}]*\\b${method}\\b`);
      if (exported.test(source)) cases.push({ file: path.relative(process.cwd(), file), pattern, method });
    }
  }
  return cases;
}

/** [shopId] 같은 자리를 실제 값으로 */
function fillPath(pattern: string, shopId: string): string {
  return pattern.replace(/\[([^\]]+)\]/g, (_, name: string) => {
    switch (name) {
      case "shopId":
      case "id":
        return shopId;
      case "yearMonth":
        return "2026-10";
      case "kind":
        return "event";
      case "size":
        return "square";
      default:
        return "mods-nonexistent";
    }
  });
}

/** 로그인 없이 불러도 되는 곳과 그때 나와야 하는 상태 */
const PUBLIC_EXPECTATIONS: Record<string, number[]> = {
  "POST /api/auth/signup": [400],
  "POST /api/auth/password-reset": [400],
  "POST /api/auth/session": [400],
  "DELETE /api/auth/session": [200], // 로그아웃: 쿠키가 없으면 할 일 없음
  "DELETE /api/auth/acting-shop": [200], // 쿠키 지우기만
  "POST /api/funnel": [400], // 퍼널 알림: 첫 화면·로그인·요금제 화면은 로그인 없이 받음 (여기 본문엔 step 이 없어 400)
};

/**
 * 입력 검사를 통과하도록 넣어 주는 본문 (권한 확인까지 실제로 닿게 하려고).
 * 여기 없는 API 는 { shopId } 만 보내서 400 이 나올 수 있다 (표시만 남김).
 */
const BODY_OVERRIDES: Record<string, Record<string, unknown>> = {
  "POST /api/ai/landing": {},
  "POST /api/ai/slot": { surface: "landing", slotId: "hero.headline" },
  "POST /api/ai/banner": { bannerType: "event", eventId: "e1" },
  "POST /api/ai/instagram": { topic: "spaceIntro" },
  "POST /api/ai/place": { mode: "intro" },
  "POST /api/ai/events": {},
  "POST /api/ai/review-reply": { reviewText: "관리가 꼼꼼해서 좋았어요." },
  "POST /api/ai/monthly-plan": { yearMonth: "2026-10", mode: "suggest" },
  "POST /api/ai/monthly-report": { yearMonth: "2026-10" },
  "POST /api/ai/check": { surface: "landing" },
  "POST /api/landing/template": { templateId: "calm" },
  "PATCH /api/shop/section": { section: "memo", data: {} },
  "POST /api/billing/checkout": { purpose: "subscribe", plan: "premium" },
  "POST /api/billing/manual-activate": { plan: "premium", periodEnd: "2026-12-31", note: "" },
};

const OK_BUT_NOTED = [400, 405, 409, 415, 422];
const cases = discoverCases();

async function call(ctx: APIRequestContext, c: RouteCase, shopId: string, baseURL?: string) {
  const url = `${fillPath(c.pattern, shopId)}?shopId=${encodeURIComponent(shopId)}`;
  const headers = { ...originHeader(baseURL), "Content-Type": "application/json" };
  const override = BODY_OVERRIDES[`${c.method} ${c.pattern}`];
  const data = override
    ? { ...override, shopId }
    : { shopId, id: shopId, plan: "premium", amount: 0, role: "manager", uid: "seed-owner" };
  if (c.method === "GET") return ctx.get(url, { headers: originHeader(baseURL), maxRedirects: 0 });
  return ctx.fetch(url, { method: c.method, headers, data, maxRedirects: 0 });
}

test.describe("로그인 없이 부르면 401", () => {
  for (const c of cases) {
    test(`${c.method} ${c.pattern}`, async ({ baseURL }) => {
      const ctx = await playwrightRequest.newContext({ baseURL });
      const res = await call(ctx, c, VICTIM_SHOPS[0], baseURL);
      const status = res.status();
      await ctx.dispose();
      if (status === 501) test.skip(true, `준비 중(501): ${c.file}`);
      const expected = PUBLIC_EXPECTATIONS[`${c.method} ${c.pattern}`];
      if (expected) {
        expect(expected).toContain(status);
        return;
      }
      expect(status >= 200 && status < 300, `로그인 없이 ${status}`).toBe(false);
      expect(status).toBeLessThan(500);
      if (OK_BUT_NOTED.includes(status)) {
        test.info().annotations.push({ type: "note", description: `${status}: 로그인 확인보다 입력 검사가 먼저 (정보는 새지 않음)` });
        return;
      }
      expect(status).toBe(401);
    });
  }
});

test.describe("owner2 가 남의 가게 id 로 부르면 401/403/404", () => {
  let ctx: APIRequestContext;

  test.beforeAll(async ({ baseURL }) => {
    ctx = await playwrightRequest.newContext({ baseURL });
    const signedIn = await emulatorSignIn(ctx, "owner2@example.com");
    expect(signedIn).not.toBeNull();
    const res = await ctx.post("/api/auth/session", { headers: originHeader(baseURL), data: { idToken: signedIn!.idToken } });
    expect(res.ok()).toBe(true);
  });

  test.afterAll(async () => {
    await ctx?.dispose();
  });

  for (const c of cases.filter((x) => !x.pattern.startsWith("/api/auth/"))) {
    for (const victim of VICTIM_SHOPS) {
      test(`${c.method} ${c.pattern} (${victim})`, async ({ baseURL }) => {
        const res = await call(ctx, c, victim, baseURL);
        const status = res.status();
        if (status === 501) test.skip(true, `준비 중(501): ${c.file}`);
        expect(status, `${c.method} ${c.pattern} 가 남의 가게에 ${status} 를 돌려줌`).not.toBeLessThan(300);
        expect(status).toBeLessThan(500);
        if (OK_BUT_NOTED.includes(status)) {
          test.info().annotations.push({ type: "note", description: `${status}: 권한 확인보다 입력 검사가 먼저 (정보는 새지 않음)` });
          return;
        }
        expect([401, 403, 404]).toContain(status);
        // 응답에 남의 가게 정보가 섞여 있지 않은지 (가게 이름)
        const text = await res.text();
        expect(text).not.toContain("예시 피부관리실");
        expect(text).not.toContain("예시 프리미엄 에스테틱");
      });
    }
  }
});

test("찾은 API 목록 (기록용)", async () => {
  expect(cases.length).toBeGreaterThan(10);
  test.info().annotations.push({ type: "routes", description: cases.map((c) => `${c.method} ${c.pattern}`).join(", ") });
});
