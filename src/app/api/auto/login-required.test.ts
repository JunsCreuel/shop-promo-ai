import { describe, expect, it, vi } from "vitest";

/**
 * 돈 드는 API 는 로그인해야 쓴다 (P-013 ①, 2026-11-26): /create 화면은 로그인 없이 열지만,
 * 분석·그림·사진·글 AI 를 부르는 /api/auto/* · /api/ai/* 는 로그인 없이 부르면 모두 401 이어야 한다.
 * 파일을 하나하나 적지 않고 폴더 안 route.ts 를 다 모아 부른다 (새 API 를 더해도 이 시험이 같이 본다).
 */
// 불러올 때 db.collection(...) 을 바로 부르는 파일이 있어 무엇을 불러도 되는 가짜 (요청이 오면 로그인 확인에서 먼저 막혀 쓰이지 않음)
vi.mock("@/lib/firebase/admin", () => {
  const stub: unknown = new Proxy(function () {}, {
    get: (_t, k) => (k === "then" ? undefined : stub),
    apply: () => stub,
  });
  return { db: stub, auth: stub, bucket: stub, adminApp: stub };
});
vi.mock("@/lib/auth/session", () => ({ getSessionUser: vi.fn(async () => null) }));

const routes = {
  ...import.meta.glob("./**/route.ts"),
  ...import.meta.glob("../ai/**/route.ts"),
};
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
type Handler = (
  req: Request,
  ctx: { params: Promise<Record<string, string>> },
) => Promise<Response>;

describe("로그인 없이 부르면 막힘 (401)", () => {
  it("모은 API 가 비어 있지 않다", () => {
    expect(Object.keys(routes).length).toBeGreaterThan(20);
    expect(Object.keys(routes)).toEqual(
      expect.arrayContaining([
        "./analyze/route.ts",
        "./photos/route.ts",
        "./image/route.ts",
        "./full/route.ts",
      ]),
    );
  });

  // 로그인 없이 여는 곳 (까닭과 남용 막기는 그 파일 시험에서): 문답 읽기 = 2026-12-01 대표 "손님이 문답하는 형식" (understand/route.test.ts — 연결당 · 전체 횟수 제한)
  const OPEN = new Set(["./understand/route.ts"]);
  for (const [file, load] of Object.entries(routes).filter(([f]) => !OPEN.has(f))) {
    it(
      file,
      async () => {
        const mod = (await load()) as Partial<Record<(typeof METHODS)[number], Handler>>;
        const handlers = METHODS.filter((m) => typeof mod[m] === "function");
        expect(handlers.length, `${file} 에 요청 처리 함수가 없음`).toBeGreaterThan(0);
        for (const method of handlers) {
          const body =
            method === "GET" || method === "DELETE"
              ? undefined
              : JSON.stringify({ text: "시험", ticket: "x", image: "data:image/png;base64,AA" });
          const req = new Request(`http://localhost/api/${file}`, {
            method,
            body,
            headers: { "content-type": "application/json" },
          });
          const res = await mod[method]!(req, { params: Promise.resolve({ id: "x" }) });
          expect(res.status, `${method} ${file}`).toBe(401);
        }
        // 처음 불러오는 파일은 모듈을 한꺼번에 읽어 전체 시험 중에는 5초를 넘기기도 한다
      },
      20_000,
    );
  }
});
