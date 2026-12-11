import { afterEach, describe, expect, it, vi } from "vitest";

/** 개인정보처리방침 "fal 은 처리 뒤 30일 안에 삭제": fal 은 요청 기록(지시문 · 사진)을 기본 90일 보관한다 → 요청마다 남기지 말라고 보낸다 */
describe("fal 요청 기록 남기지 않기", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("그림 요청에 X-Fal-Store-IO: 0 을 붙인다", async () => {
    const calls: { url: string; headers: Headers }[] = [];
    vi.stubEnv("FAL_KEY", "test-key");
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      calls.push({ url: String(url), headers: new Headers(init?.headers) });
      return Response.json({ request_id: "r1", status: "IN_QUEUE" });
    });
    const { falClient } = await import("./imageGen");
    await falClient().queue.submit("fal-ai/nano-banana-pro/edit", {
      input: { prompt: "x", image_urls: [] },
    });

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain("queue.fal.run");
    expect(calls[0].headers.get("x-fal-store-io")).toBe("0");
    // 로그인 열쇠는 그대로 간다 (머리말을 더하다 지우지 않게)
    expect(calls[0].headers.get("authorization")).toBe("Key test-key");
  });
});
