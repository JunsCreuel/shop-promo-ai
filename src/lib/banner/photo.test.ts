import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebase/storage", () => ({ publicUrl: (path: string) => `http://storage.test/${encodeURIComponent(path)}` }));
const { loadPhotoDataUri, sniffImageType } = await import("./photo");

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);

afterEach(() => vi.unstubAllGlobals());

describe("배경 사진 읽기", () => {
  it("파일 앞부분으로 형식 확인 (PNG·JPEG 만)", () => {
    expect(sniffImageType(PNG)).toBe("image/png");
    expect(sniffImageType(JPEG)).toBe("image/jpeg");
    expect(sniffImageType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });

  it("우리 저장소 주소로만 요청하고 data: 주소로 바꾼다", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(PNG, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await loadPhotoDataUri("shops/s1/photos/a.png")).toMatch(/^data:image\/png;base64,/);
    expect(fetchMock.mock.calls[0][0]).toBe("http://storage.test/shops%2Fs1%2Fphotos%2Fa.png");
  });

  it("8MB 를 넘거나, 이미지가 아니거나, 실패하면 null (사진 없이 그림)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(PNG, { status: 200, headers: { "content-length": String(9 * 1024 * 1024) } })));
    expect(await loadPhotoDataUri("shops/s1/photos/a.png")).toBeNull();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>", { status: 200 })));
    expect(await loadPhotoDataUri("shops/s1/photos/a.png")).toBeNull();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 404 })));
    expect(await loadPhotoDataUri("shops/s1/photos/a.png")).toBeNull();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await loadPhotoDataUri("shops/s1/photos/a.png")).toBeNull();
  });
});
