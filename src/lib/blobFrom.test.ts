import { afterEach, describe, expect, it, vi } from "vitest";
import { blobFrom, dataUrlToBlob } from "./blobFrom";

/**
 * P-009 (2026-11-25 서비스기획팀 재현): 실제 사이트에서 블로그 사진 "다운로드"가 파일 0개 — 화면이 그림(data: URL)을 fetch 로 Blob 으로 바꾸는데
 * 보안 헤더 connect-src 가 data: 를 막는다. 팀장 결정: 보안 헤더는 넓히지 않고, data URL 은 fetch 없이(atob → 바이트) Blob 으로.
 */
const PNG_1PX =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

afterEach(() => vi.unstubAllGlobals());

describe("data URL → Blob (fetch 없이)", () => {
  it("base64 그림: 종류와 바이트가 그대로", async () => {
    const b = dataUrlToBlob(PNG_1PX);
    expect(b.type).toBe("image/png");
    const bytes = new Uint8Array(await b.arrayBuffer());
    expect([...bytes.slice(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]); // PNG 머리
    expect(bytes.length).toBe(Buffer.from(PNG_1PX.split(",")[1], "base64").length);
  });

  it("글자 data URL 도", async () => {
    const b = dataUrlToBlob("data:text/plain,%ED%95%9C%EA%B8%80");
    expect(b.type).toBe("text/plain");
    expect(await b.text()).toBe("한글");
  });

  it("data URL 이 아니면 오류", () => {
    expect(() => dataUrlToBlob("https://example.com/a.png")).toThrow();
  });
});

describe("그림 주소 → Blob", () => {
  it("data URL 은 fetch 를 부르지 않는다 (보안 헤더에 막히므로)", async () => {
    const fetchSpy = vi.fn(() => Promise.reject(new Error("connect-src")));
    vi.stubGlobal("fetch", fetchSpy);
    const b = await blobFrom(PNG_1PX);
    expect(b.type).toBe("image/png");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("저장소 주소(같은 사이트)는 fetch 로 받는다, 실패 응답이면 오류", async () => {
    const ok = new Response(new Blob([new Uint8Array([1, 2, 3])], { type: "image/webp" }), {
      status: 200,
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(ok)),
    );
    expect((await blobFrom("/api/designs/x/asset/0123456789abcdef.webp")).size).toBe(3);
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("no", { status: 404 }))),
    );
    await expect(blobFrom("/api/designs/x/asset/missing.webp")).rejects.toThrow();
  });
});
